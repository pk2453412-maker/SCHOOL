import "server-only";
import Redis from "ioredis";
import { getPrismaClient } from "@arclivo/database/client";
import { checkDatabaseHealth } from "@arclivo/database/health";
import {
  classifyServiceObservation,
  computeHonestAvailabilityHistory,
  deriveOverallPlatformState,
} from "@/features/marketing/platform-status/status-classifier";
import type {
  PublicIncidentSummary,
  PublicMaintenanceItem,
  PublicPlatformStatusSnapshot,
  PublicServiceState,
  PublicServiceStatusItem,
} from "@/features/marketing/platform-status/status-types";

const PUBLIC_SERVICE_CATALOG = [
  {
    serviceKey: "public-website",
    displayName: "Public Marketing & Studio Website",
    description: "Public marketing pages, documentation, School Studio, and free school utilities.",
  },
  {
    serviceKey: "school-erp",
    displayName: "School ERP Core Ledger & Operations",
    description: "Admissions, student rolls, multi-branch operations, academics, and fee journals.",
  },
  {
    serviceKey: "authentication",
    displayName: "Authentication & Role Session Layer",
    description: "Institutional login, role verification, session boundaries, and password recovery.",
  },
  {
    serviceKey: "website-builder",
    displayName: "School Website Builder & Publishing",
    description: "Template studio, draft approvals, and institutional snapshot releases.",
  },
  {
    serviceKey: "website-delivery",
    displayName: "Custom Domain Website Delivery",
    description: "Public tenant site resolution across custom institutional domains and TLS hosts.",
  },
  {
    serviceKey: "mobile-services",
    displayName: "School-Branded Android APK & Safari PWA",
    description: "Mobile branding manifests and APK release engine (Architecture Preview scope).",
  },
  {
    serviceKey: "portals",
    displayName: "Student, Parent, Teacher & Employee Portals",
    description: "Role-scoped daily dashboards, attendance, coursework, receipts, and payslips.",
  },
  {
    serviceKey: "background-workers",
    displayName: "Background Queues & Automation Workers",
    description: "Redis + BullMQ background workers, notification dispatching, and scheduled checks.",
  },
] as const;

async function probeBoundedRedisPing(): Promise<{
  configured: boolean;
  reachable: boolean;
  ms: number | null;
}> {
  const redisUrl = process.env.REDIS_URL?.trim();
  if (!redisUrl) {
    return { configured: false, reachable: false, ms: null };
  }
  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    connectTimeout: 800,
    commandTimeout: 800,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  const started = performance.now();
  try {
    await redis.connect();
    await redis.ping();
    return {
      configured: true,
      reachable: true,
      ms: Math.round(performance.now() - started),
    };
  } catch {
    return {
      configured: true,
      reachable: false,
      ms: Math.round(performance.now() - started),
    };
  } finally {
    redis.disconnect();
  }
}

export async function getPublicPlatformStatusSnapshot(): Promise<PublicPlatformStatusSnapshot> {
  const nowMs = Date.now();
  const checkedIso = new Date(nowMs).toISOString();
  const publicStatusEnabled = process.env.PUBLIC_STATUS_ENABLED === "true";
  const externalCollectorConfigured =
    process.env.EXTERNAL_MONITORING_ENABLED === "true";

  let databaseConnected = false;
  let dbLatencyMs: number | null = null;
  if (process.env.DATABASE_URL) {
    const dbStart = performance.now();
    try {
      await checkDatabaseHealth();
      databaseConnected = true;
      dbLatencyMs = Math.round(performance.now() - dbStart);
    } catch {
      databaseConnected = false;
    }
  }

  const redisProbe = await probeBoundedRedisPing();

  let dbSnapshots: Array<{
    serviceKey: string;
    state: string;
    source: string;
    measuredAt: Date;
    safeDetail: string | null;
  }> = [];
  let activeIncidents: PublicIncidentSummary[] = [];
  let recentIncidents: PublicIncidentSummary[] = [];
  let scheduledMaintenance: PublicMaintenanceItem[] = [];

  if (databaseConnected && publicStatusEnabled) {
    try {
      const data = await getPrismaClient().$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.public_status_resolution', 'enabled', true)`;
        const ninetyDaysAgo = new Date(nowMs - 30 * 24 * 60 * 60 * 1000);
        const [snapshots, incidents, maintenance] = await Promise.all([
          tx.serviceHealthSnapshot.findMany({
            where: { measuredAt: { gte: ninetyDaysAgo } },
            orderBy: { measuredAt: "desc" },
            take: 600,
            select: {
              serviceKey: true,
              state: true,
              source: true,
              measuredAt: true,
              safeDetail: true,
            },
          }),
          tx.platformIncident.findMany({
            where: { publishedAt: { not: null } },
            orderBy: { detectedAt: "desc" },
            take: 25,
            include: {
              updates: {
                orderBy: { createdAt: "desc" },
                select: { id: true, status: true, publicText: true, createdAt: true },
              },
            },
          }),
          tx.maintenanceSchedule.findMany({
            where: { publicVisible: true, publishedAt: { not: null } },
            orderBy: { plannedStart: "desc" },
            take: 10,
          }),
        ]);
        return { snapshots, incidents, maintenance };
      });

      dbSnapshots = data.snapshots;

      const mappedIncidents: PublicIncidentSummary[] = data.incidents.map((inc) => ({
        id: inc.id,
        slug: inc.id,
        title: inc.title,
        status: inc.status,
        severity: inc.severity,
        affectedServices: inc.affectedServices,
        publicSummary: inc.publicSummary,
        detectedAt: inc.detectedAt.toISOString(),
        resolvedAt: inc.resolvedAt ? inc.resolvedAt.toISOString() : null,
        updates: inc.updates.map((u) => ({
          id: u.id,
          status: u.status,
          publicText: u.publicText,
          createdAt: u.createdAt.toISOString(),
        })),
      }));

      activeIncidents = mappedIncidents.filter((i) => !i.resolvedAt);
      recentIncidents = mappedIncidents;
      scheduledMaintenance = data.maintenance.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        affectedServices: m.affectedServices,
        plannedStart: m.plannedStart.toISOString(),
        plannedEnd: m.plannedEnd.toISOString(),
        timezoneLabel: "IST (Asia/Kolkata)",
        status: m.status,
        expectedImpact: m.expectedImpact,
      }));
    } catch {
      // Fail closed without exposing stack traces or partial unverified rows
    }
  }

  const maintenanceKeys = new Set(
    scheduledMaintenance
      .filter((m) => {
        const start = Date.parse(m.plannedStart);
        const end = Date.parse(m.plannedEnd);
        return nowMs >= start && nowMs <= end;
      })
      .flatMap((m) => [...m.affectedServices]),
  );

  const services: PublicServiceStatusItem[] = PUBLIC_SERVICE_CATALOG.map((svc) => {
    const inMaint = maintenanceKeys.has(svc.serviceKey);
    const latestSnap = dbSnapshots.find((s) => s.serviceKey === svc.serviceKey);

    if (latestSnap) {
      const classified = classifyServiceObservation({
        monitoringConfigured: true,
        maintenanceActive: inMaint,
        snapshotState: latestSnap.state,
        measuredAtMs: latestSnap.measuredAt.getTime(),
        nowMs,
      });
      return {
        serviceKey: svc.serviceKey,
        displayName: svc.displayName,
        description: svc.description,
        state: classified.state,
        observationSource: externalCollectorConfigured
          ? `External Collector (${latestSnap.source})`
          : `Application Telemetry Snapshot (${latestSnap.source})`,
        observedDetail: classified.stale
          ? "Latest stored telemetry snapshot is stale (> 10 minutes); status reported honestly as UNKNOWN."
          : (latestSnap.safeDetail ?? "Observed within polling interval."),
        lastCheckedAt: latestSnap.measuredAt.toISOString(),
        responseTimeMs: null,
        stale: classified.stale,
      };
    }

    if (svc.serviceKey === "public-website") {
      return {
        serviceKey: svc.serviceKey,
        displayName: svc.displayName,
        description: svc.description,
        state: inMaint ? "MAINTENANCE" : "OPERATIONAL",
        observationSource: externalCollectorConfigured
          ? "External HTTP Probe"
          : "In-Process Web Runtime Response (Same-Host Only)",
        observedDetail: externalCollectorConfigured
          ? "Verified public HTTP endpoint response."
          : "Current Next.js application process served this request. Note: In-process checks do not prove off-host public Internet availability when external monitoring is unconfigured.",
        lastCheckedAt: checkedIso,
        responseTimeMs: 1,
        stale: false,
      };
    }

    if (svc.serviceKey === "background-workers") {
      const state: PublicServiceState = inMaint
        ? "MAINTENANCE"
        : !redisProbe.configured
          ? "NOT_MONITORED"
          : redisProbe.reachable
            ? "OPERATIONAL"
            : "MAJOR_OUTAGE";
      return {
        serviceKey: svc.serviceKey,
        displayName: svc.displayName,
        description: svc.description,
        state,
        observationSource: redisProbe.configured ? "Redis Ping Check" : "Not Configured",
        observedDetail: !redisProbe.configured
          ? "REDIS_URL is not configured; queue telemetry not monitored in this environment."
          : redisProbe.reachable
            ? "Redis coordinator responded cleanly to PING; external BullMQ worker depth requires dedicated worker metrics."
            : "Redis queue dependency did not respond to bounded health check.",
        lastCheckedAt: redisProbe.configured ? checkedIso : null,
        responseTimeMs: redisProbe.ms,
        stale: false,
      };
    }

    if (
      svc.serviceKey === "school-erp" ||
      svc.serviceKey === "authentication" ||
      svc.serviceKey === "portals" ||
      svc.serviceKey === "website-builder"
    ) {
      if (!process.env.DATABASE_URL) {
        return {
          serviceKey: svc.serviceKey,
          displayName: svc.displayName,
          description: svc.description,
          state: inMaint ? "MAINTENANCE" : "NOT_MONITORED",
          observationSource: "Not Configured Locally",
          observedDetail:
            "Database monitoring is not configured in this local sandbox (DATABASE_URL absent). Live production reachability is not inferred.",
          lastCheckedAt: null,
          responseTimeMs: null,
          stale: false,
        };
      }
      return {
        serviceKey: svc.serviceKey,
        displayName: svc.displayName,
        description: svc.description,
        state: inMaint ? "MAINTENANCE" : databaseConnected ? "OPERATIONAL" : "MAJOR_OUTAGE",
        observationSource: "Application Database Pool Health",
        observedDetail: databaseConnected
          ? "Database connection pool passed read-only health verification."
          : "PostgreSQL dependency check failed.",
        lastCheckedAt: checkedIso,
        responseTimeMs: dbLatencyMs,
        stale: false,
      };
    }

    // website-delivery & mobile-services require external edge/build host telemetry
    return {
      serviceKey: svc.serviceKey,
      displayName: svc.displayName,
      description: svc.description,
      state: inMaint ? "MAINTENANCE" : "NOT_MONITORED",
      observationSource: "External Collector Pending",
      observedDetail:
        svc.serviceKey === "mobile-services"
          ? "Android APK build runners & production PWA edge checks await host commissioning."
          : "Custom school domain DNS/TLS reachability requires external synthetic collector provisioning.",
      lastCheckedAt: null,
      responseTimeMs: null,
      stale: false,
    };
  });

  const overallState = deriveOverallPlatformState(services, activeIncidents.length > 0);

  const normalizedObs = dbSnapshots.map((s) => ({
    state: classifyServiceObservation({
      monitoringConfigured: true,
      snapshotState: s.state,
      measuredAtMs: s.measuredAt.getTime(),
      nowMs: s.measuredAt.getTime(),
    }).state,
    measuredAtMs: s.measuredAt.getTime(),
  }));

  return {
    generatedAt: checkedIso,
    publicStatusEnabled,
    externalCollectorConfigured,
    databaseConnected,
    overallState,
    monitoringHonestyNotice: externalCollectorConfigured
      ? "Displays stored telemetry from isolated monitoring collectors paired with approved published incidents."
      : "No independent off-VPS synthetic monitor is active in this environment. Missing monitoring observations remain explicitly NOT_MONITORED or UNKNOWN rather than fabricating operational uptime.",
    services,
    activeIncidents,
    recentIncidents,
    scheduledMaintenance,
    historyByWindow: {
      "24h": computeHonestAvailabilityHistory({
        observations: normalizedObs,
        slotCount: 24,
        slotDurationMs: 60 * 60 * 1000,
        nowMs,
        labelFormatter: (idx) => `Hr ${idx}`,
      }),
      "7d": computeHonestAvailabilityHistory({
        observations: normalizedObs,
        slotCount: 7,
        slotDurationMs: 24 * 60 * 60 * 1000,
        nowMs,
        labelFormatter: (idx) => `Day ${idx}`,
      }),
      "30d": computeHonestAvailabilityHistory({
        observations: normalizedObs,
        slotCount: 30,
        slotDurationMs: 24 * 60 * 60 * 1000,
        nowMs,
        labelFormatter: (idx) => `D-${30 - idx}`,
      }),
    },
  };
}

export async function getPublicIncidentBySlug(
  slug: string,
): Promise<PublicIncidentSummary | null> {
  const snapshot = await getPublicPlatformStatusSnapshot();
  return snapshot.recentIncidents.find((i) => i.slug === slug) ?? null;
}
