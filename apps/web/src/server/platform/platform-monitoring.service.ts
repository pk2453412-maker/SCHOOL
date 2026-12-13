import "server-only";
import Redis from "ioredis";
import { getServerEnv } from "@arclivo/config/server-env";
import { checkDatabaseHealth } from "@arclivo/database/health";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { PlatformReportingError } from "./platform-reporting.service";

export type PlatformHealthStatus = "HEALTHY" | "DEGRADED" | "UNAVAILABLE" | "UNKNOWN";

export interface PlatformServiceHealth {
  service: string;
  status: PlatformHealthStatus;
  responseTimeMs: number | null;
  lastCheckedAt: string | null;
  summary: string;
  metricSource: string;
}

async function checkPostgreSQL(): Promise<PlatformServiceHealth> {
  const startedAt = performance.now();
  const checkedAt = new Date().toISOString();
  try {
    await checkDatabaseHealth();
    return {
      service: "PostgreSQL",
      status: "HEALTHY",
      responseTimeMs: Math.round(performance.now() - startedAt),
      lastCheckedAt: checkedAt,
      summary: "A read-only connection check succeeded.",
      metricSource: "Application runtime connection pool",
    };
  } catch {
    console.error("Platform PostgreSQL health check failed.");
    return {
      service: "PostgreSQL",
      status: "UNAVAILABLE",
      responseTimeMs: Math.round(performance.now() - startedAt),
      lastCheckedAt: checkedAt,
      summary: "The application runtime could not complete a database connection check.",
      metricSource: "Application runtime connection pool",
    };
  }
}

async function checkRedis(): Promise<PlatformServiceHealth> {
  const checkedAt = new Date().toISOString();
  const url = getServerEnv().REDIS_URL;
  if (!url) {
    return {
      service: "Redis",
      status: "UNKNOWN",
      responseTimeMs: null,
      lastCheckedAt: null,
      summary: "Redis is not configured in the server environment.",
      metricSource: "Server configuration",
    };
  }

  const redis = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 1_000,
    commandTimeout: 1_000,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  const startedAt = performance.now();
  try {
    await redis.connect();
    await redis.ping();
    return {
      service: "Redis",
      status: "HEALTHY",
      responseTimeMs: Math.round(performance.now() - startedAt),
      lastCheckedAt: checkedAt,
      summary: "A Redis ping succeeded; memory, client, and queue metrics are not collected.",
      metricSource: "Redis PING",
    };
  } catch {
    console.warn("Platform Redis health check failed.");
    return {
      service: "Redis",
      status: "UNAVAILABLE",
      responseTimeMs: Math.round(performance.now() - startedAt),
      lastCheckedAt: checkedAt,
      summary: "Redis did not respond to the bounded health check.",
      metricSource: "Redis PING",
    };
  } finally {
    redis.disconnect();
  }
}

export async function getPlatformSystemHealth(actor: VerifiedPlatformActor) {
  const decision = await authorizePlatformPermission({
    actor,
    permission: "platform.system.health",
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new PlatformReportingError("System health access is not authorized.", "FORBIDDEN");
  }

  const services = await Promise.all([checkPostgreSQL(), checkRedis()]);
  return {
    checkedAt: new Date().toISOString(),
    services,
    hostMetrics: {
      status: "UNKNOWN" as const,
      summary: "No isolated host-metrics collector is configured.",
      metricSource: "Not configured",
    },
    workers: {
      status: "UNKNOWN" as const,
      summary: "No worker heartbeat or registered queue metrics provider is connected.",
      metricSource: "Not configured",
    },
    backups: {
      status: "UNKNOWN" as const,
      summary: "No verified backup manifest provider is connected.",
      metricSource: "Not configured",
    },
    storageCapacity: {
      status: "UNKNOWN" as const,
      summary: "Physical capacity is not collected. The dashboard reports logical usage from active FileAsset metadata only.",
      metricSource: "FileAsset metadata",
    },
  };
}
