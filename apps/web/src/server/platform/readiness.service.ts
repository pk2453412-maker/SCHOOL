import "server-only";
import { access, constants, readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { getServerEnv } from "@arclivo/config/server-env";
import { getStorageRoot } from "@arclivo/storage";
import {
  authorizePlatformPermission,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { getPlatformSystemHealth } from "./platform-monitoring.service";
import { PlatformReportingError } from "./platform-reporting.service";
import { evaluateBackupFreshness } from "./backup-readiness";

export interface ReadinessCheckItem {
  key: string;
  label: string;
  status: "PASS" | "ATTENTION" | "UNAVAILABLE" | "UNCONFIGURED";
  summary: string;
}

export interface PlatformReadinessReport {
  checkedAt: string;
  nodeEnv: string;
  coreServices: Awaited<ReturnType<typeof getPlatformSystemHealth>>["services"];
  storageCheck: ReadinessCheckItem;
  backupCheck: ReadinessCheckItem;
  securityEnvChecks: ReadinessCheckItem[];
  externalAdapters: ReadinessCheckItem[];
  migrationCount: number | null;
}

function checkSecretConfigured(value: string | undefined, minLength = 16): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.length < minLength) return false;
  return !/CHANGE_ME|REPLACE_WITH|GENERATE_SECURE|dev-only/i.test(trimmed);
}

async function probeStorageWritable(storageRootConfig: string): Promise<ReadinessCheckItem> {
  try {
    const resolvedRoot = getStorageRoot(storageRootConfig);
    await access(resolvedRoot, constants.R_OK | constants.W_OK);
    return {
      key: "storage_root",
      label: "Persistent Local Storage",
      status: "PASS",
      summary: "Configured STORAGE_ROOT directory is present and readable/writable.",
    };
  } catch {
    return {
      key: "storage_root",
      label: "Persistent Local Storage",
      status: "UNAVAILABLE",
      summary:
        "Configured STORAGE_ROOT is not yet initialized or not writable by the runtime user.",
    };
  }
}

async function probeLatestBackupManifest(): Promise<ReadinessCheckItem> {
  const backupRoot = process.env.BACKUP_ROOT?.trim();
  if (!backupRoot) {
    return {
      key: "backup_manifest",
      label: "Encrypted Backup Freshness",
      status: "UNCONFIGURED",
      summary: "BACKUP_ROOT is not configured in the application environment.",
    };
  }

  try {
    const dailyDir = resolve(backupRoot, "daily");
    const entries = (await readdir(dailyDir)).sort();
    const latest = entries[entries.length - 1];
    if (!latest) {
      return {
        key: "backup_manifest",
        label: "Encrypted Backup Freshness",
        status: "ATTENTION",
        summary: "No encrypted backup snapshot folder was found under BACKUP_ROOT/daily.",
      };
    }
    const backupDir = resolve(dailyDir, latest);
    const [manifestText, databaseBackupExists, storageBackupExists] = await Promise.all([
      readFile(resolve(backupDir, "manifest.json"), "utf8").catch(() => null),
      stat(resolve(backupDir, "postgres.dump.enc"))
        .then((info) => info.isFile() && info.size > 0)
        .catch(() => false),
      stat(resolve(backupDir, "storage.tar.gz.enc"))
        .then((info) => info.isFile() && info.size > 0)
        .catch(() => false),
    ]);
    return evaluateBackupFreshness({
      manifestText,
      databaseBackupExists,
      storageBackupExists,
      nowMs: Date.now(),
    });
  } catch {
    return {
      key: "backup_manifest",
      label: "Encrypted Backup Freshness",
      status: "UNAVAILABLE",
      summary:
        "Backup root could not be read from the web runtime (isolated backup host or uninitialized mount).",
    };
  }
}

async function countPrismaMigrations(): Promise<number | null> {
  const candidates = [
    resolve(process.cwd(), "packages/database/prisma/migrations"),
    resolve(process.cwd(), "../../packages/database/prisma/migrations"),
  ];
  for (const dir of candidates) {
    try {
      const items = await readdir(dir, { withFileTypes: true });
      return items.filter((d) => d.isDirectory()).length;
    } catch {
      continue;
    }
  }
  return null;
}

export async function getPlatformReadinessReport(
  actor: VerifiedPlatformActor,
): Promise<PlatformReadinessReport> {
  const decision = await authorizePlatformPermission({
    actor,
    permission: "platform.system.health",
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new PlatformReportingError("Readiness inspection is not authorized.", "FORBIDDEN");
  }

  const env = getServerEnv();
  const [systemHealth, storageCheck, backupCheck, migrationCount] = await Promise.all([
    getPlatformSystemHealth(actor),
    probeStorageWritable(env.STORAGE_ROOT),
    probeLatestBackupManifest(),
    countPrismaMigrations(),
  ]);

  const securityEnvChecks: ReadinessCheckItem[] = [
    {
      key: "database_url",
      label: "PostgreSQL Runtime URL",
      status: checkSecretConfigured(env.DATABASE_URL, 16) ? "PASS" : "UNCONFIGURED",
      summary: env.DATABASE_URL
        ? "DATABASE_URL is configured (should bind to non-superuser RLS-enforced app role)."
        : "DATABASE_URL is not set.",
    },
    {
      key: "redis_url",
      label: "Redis Connection URL",
      status: checkSecretConfigured(env.REDIS_URL, 10) ? "PASS" : "UNCONFIGURED",
      summary: env.REDIS_URL ? "REDIS_URL is present." : "REDIS_URL is not configured.",
    },
    {
      key: "auth_secret",
      label: "Session Signing Secret",
      status: checkSecretConfigured(env.AUTH_SECRET, 32) ? "PASS" : "ATTENTION",
      summary: checkSecretConfigured(env.AUTH_SECRET, 32)
        ? "AUTH_SECRET meets minimum 32-character configuration length."
        : "AUTH_SECRET is unset or shorter than 32 characters.",
    },
    {
      key: "qr_secret",
      label: "Exam QR Signing Key",
      status:
        checkSecretConfigured(process.env.EXAM_QR_SIGNING_SECRET, 16) ||
        checkSecretConfigured(process.env.AUTH_SESSION_SECRET, 16)
          ? "PASS"
          : env.NODE_ENV === "production"
            ? "UNAVAILABLE"
            : "ATTENTION",
      summary:
        "Production exam QR verification requires EXAM_QR_SIGNING_SECRET or AUTH_SESSION_SECRET.",
    },
  ];

  const externalAdapters: ReadinessCheckItem[] = [
    {
      key: "billing_gateway",
      label: "SaaS Subscription Billing Gateway",
      status: env.BILLING_GATEWAY_ENABLED === "true" ? "PASS" : "UNCONFIGURED",
      summary: `BILLING_GATEWAY_ENABLED=${env.BILLING_GATEWAY_ENABLED} (mode=${env.BILLING_MODE}).`,
    },
    {
      key: "school_fee_gateway",
      label: "School Fee Collection Gateway",
      status: env.FINANCE_GATEWAY_ENABLED === "true" ? "PASS" : "UNCONFIGURED",
      summary: `FINANCE_GATEWAY_ENABLED=${env.FINANCE_GATEWAY_ENABLED} (mode=${env.FINANCE_GATEWAY_MODE}).`,
    },
    {
      key: "communication_delivery",
      label: "Live Communication Adapters",
      status: env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "true" ? "PASS" : "UNCONFIGURED",
      summary: `COMMUNICATION_LIVE_DELIVERY_ENABLED=${env.COMMUNICATION_LIVE_DELIVERY_ENABLED}.`,
    },
    {
      key: "domain_provisioning",
      label: "Automated Custom Domain Provisioning",
      status: env.DOMAIN_PROVISIONING_ENABLED === "true" ? "PASS" : "UNCONFIGURED",
      summary: `DOMAIN_PROVISIONING_ENABLED=${env.DOMAIN_PROVISIONING_ENABLED}.`,
    },
  ];

  return {
    checkedAt: systemHealth.checkedAt,
    nodeEnv: env.NODE_ENV,
    coreServices: systemHealth.services,
    storageCheck,
    backupCheck,
    securityEnvChecks,
    externalAdapters,
    migrationCount,
  };
}
