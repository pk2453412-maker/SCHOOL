import "server-only";
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { z } from "zod";
import { getServerEnv } from "@arclivo/config/server-env";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import type { Prisma } from "@arclivo/database/client";
import { companyTransaction, hasCompanyPermission } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

const settingKeys = ["general", "school_defaults", "subscription", "security", "backup_policy", "communication", "retention", "legal_links"] as const;
const settingKeySchema = z.enum(settingKeys);
export type PlatformSystemSettingKey = (typeof settingKeys)[number];
const timezone = z.string().trim().min(1).max(64).refine((name) => {
  try { new Intl.DateTimeFormat("en", { timeZone: name }); return true; } catch { return false; }
}, "Enter a valid IANA time zone.");
const secureUrl = z.string().trim().url().max(500).refine((value) => {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) return false;
  return [...url.searchParams.keys()].every((key) => !/(password|secret|token|credential|api.?key|signature|auth)/i.test(key));
}, "Use an HTTPS URL without embedded credentials or secret parameters.");
const settingValueSchemas: Record<PlatformSystemSettingKey, z.ZodTypeAny> = {
  general: z.object({ platformName: z.string().trim().min(2).max(100).optional(), defaultTimezone: timezone.optional(), defaultCurrency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).optional(), defaultLanguage: z.enum(["en", "hi"]).optional(), dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).optional(), timeFormat: z.enum(["12h", "24h"]).optional() }).strict(),
  school_defaults: z.object({ defaultTrialDays: z.number().int().min(0).max(365).optional(), defaultStudentAllowance: z.number().int().min(0).max(10_000_000).optional(), defaultEmployeeAllowance: z.number().int().min(0).max(1_000_000).optional(), defaultBranchAllowance: z.number().int().min(1).max(100_000).optional(), defaultStorageGiB: z.number().int().min(1).max(1_000_000).optional(), schoolCodePrefix: z.string().trim().regex(/^[A-Z0-9]{1,10}$/).optional(), defaultSchoolStatus: z.enum(["TRIAL", "ACTIVE", "PENDING"]).optional() }).strict(),
  subscription: z.object({ defaultPlanCode: z.string().trim().max(80).optional(), gracePeriodDays: z.number().int().min(0).max(90).optional(), invoicePrefix: z.string().trim().regex(/^[A-Z0-9/-]{1,20}$/).optional(), approvedDiscountLimitPercent: z.number().min(0).max(100).optional() }).strict(),
  security: z.object({ adminSessionMinutes: z.number().int().min(5).max(10_080).optional(), inactivityTimeoutMinutes: z.number().int().min(5).max(1440).optional(), requireAdminMfa: z.boolean().optional(), notifyOnAdminLogin: z.boolean().optional(), sensitiveActionConfirmation: z.boolean().optional() }).strict(),
  backup_policy: z.object({ defaultRetentionDays: z.number().int().min(1).max(3650).optional(), requireIntegrityVerification: z.boolean().optional(), requireIsolatedRestoreVerification: z.boolean().optional(), failureNotificationEnabled: z.boolean().optional() }).strict(),
  communication: z.object({ businessTimezone: timezone.optional(), businessHoursStart: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).optional(), businessHoursEnd: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).optional(), quietHoursStart: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).optional(), quietHoursEnd: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).optional() }).strict(),
  retention: z.object({ operationalLogsDays: z.number().int().min(1).max(3650).optional(), temporaryExportsHours: z.number().int().min(1).max(720).optional(), supportHistoryDays: z.number().int().min(30).max(36_500).optional(), auditHistoryDays: z.number().int().min(365).max(36_500).optional() }).strict(),
  legal_links: z.object({ termsUrl: secureUrl.optional(), privacyPolicyUrl: secureUrl.optional(), refundPolicyUrl: secureUrl.optional(), partnerAgreementUrl: secureUrl.optional() }).strict(),
};

const backupScheduleSchema = z.object({
  name: z.string().trim().min(2).max(140),
  backupType: z.enum(["DATABASE", "SCHOOL_EXPORT", "FILES", "WEBSITE", "CONFIGURATION", "COMPLETE"]),
  source: z.enum(["POSTGRESQL", "FILE_STORAGE", "PLATFORM"]),
  destinationRef: z.string().trim().min(2).max(120).regex(/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/),
  frequency: z.enum(["HOURLY", "DAILY", "WEEKLY", "MONTHLY", "CUSTOM"]),
  scheduleTime: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/),
  scheduleExpression: z.string().trim().max(120).regex(/^[0-9*/,-]+(?: [0-9*/,-]+){4}$/).optional().or(z.literal("")),
  timezone: z.string().min(1).max(64).refine((name) => {
    try { new Intl.DateTimeFormat("en", { timeZone: name }); return true; } catch { return false; }
  }, "Enter a valid IANA time zone."),
  retentionDays: z.number().int().min(1).max(3650),
  compressionEnabled: z.boolean().default(true),
  protectedStorage: z.boolean().default(true),
  failureNotificationEnabled: z.boolean().default(true),
  enabled: z.boolean().default(false),
}).strict().refine((input) => (input.frequency === "CUSTOM") === Boolean(input.scheduleExpression), "A custom schedule requires a five-field schedule expression; other schedules must leave it blank.");

const restoreRequestSchema = z.object({
  backupId: z.uuid(),
  scope: z.enum(["PLATFORM", "SCHOOL", "FILES", "WEBSITE", "CONFIGURATION"]),
  schoolId: z.uuid().nullable().default(null),
  targetEnvironment: z.enum(["ISOLATED_QA", "STAGING"]),
  reason: z.string().trim().min(12).max(500),
}).strict().refine((input) => (input.scope === "SCHOOL") === Boolean(input.schoolId), "Choose exactly one school for a school-scoped recovery request.");

const releaseSchema = z.object({
  version: z.string().trim().min(1).max(80).regex(/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/),
  title: z.string().trim().min(3).max(180),
  sourceRevision: z.string().trim().max(80).regex(/^[A-Fa-f0-9]{7,80}$/).optional().or(z.literal("")),
  environment: z.enum(["DEVELOPMENT", "TEST", "STAGING", "PRODUCTION"]),
  releaseNotes: z.string().trim().max(10_000),
  migrationRequired: z.boolean(),
  applicationCompatibility: z.array(z.string().trim().min(1).max(80)).max(50),
  knownIssues: z.array(z.string().trim().min(1).max(500)).max(100),
}).strict();
const systemAlertRuleSchema = z.object({
  key: z.string().trim().min(2).max(100).regex(/^[a-z0-9._-]+$/),
  threshold: z.number().min(0).max(1_000_000).nullable(),
  durationSeconds: z.number().int().min(0).max(86_400),
  cooldownSeconds: z.number().int().min(60).max(604_800),
  reason: z.string().trim().min(8).max(500),
}).strict();
const applicationErrorUpdateSchema = z.object({
  id: z.uuid(),
  status: z.enum(["NEW", "ACKNOWLEDGED", "INVESTIGATING", "IN_PROGRESS", "RESOLVED", "REOPENED", "IGNORED"]),
  resolutionNotes: z.string().trim().max(1000).optional(),
}).strict().refine((input) => input.status !== "RESOLVED" || Boolean(input.resolutionNotes && input.resolutionNotes.length >= 8), "Add at least eight characters of resolution evidence before resolving an incident.");

function requireAuthorizedSetting(key: PlatformSystemSettingKey, value: unknown) {
  const parsed = settingValueSchemas[key].safeParse(value);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Invalid platform settings.", "INVALID_INPUT");
  const setting = parsed.data as Record<string, unknown>;
  if (!Object.keys(setting).length) throw new PlatformReportingError("Enter at least one supported setting.", "INVALID_INPUT");
  const serialized = JSON.stringify(setting);
  if (serialized.length > 20_000) throw new PlatformReportingError("Settings cannot exceed 20 KB.", "INVALID_INPUT");
  if (/(password|secret|token|credential|private.?key|api.?key|connection.?string)\s*[:=]/i.test(serialized)) throw new PlatformReportingError("Credential material cannot be stored in platform settings.", "INVALID_INPUT");
  return setting;
}

function sanitizeAdminText(value: string, maximum = 500) {
  return value
    .replace(/(?:postgres(?:ql)?:\/\/|redis(?:s)?:\/\/)[^\s]+/gi, "[connection reference redacted]")
    .replace(/\b(?:bearer\s+)?[A-Za-z0-9_-]{32,}\b/gi, "[token redacted]")
    .replace(/(password|secret|token|api[_ -]?key|credential)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redacted]")
    .slice(0, maximum);
}

function backupRunnerConfiguration() {
  const shared = Boolean(process.env.BACKUP_ROOT?.trim() && process.env.STORAGE_ROOT?.trim());
  const dailyRunner = shared && Boolean(process.env.BACKUP_ENCRYPTION_PASSPHRASE?.trim());
  const ageRunner = shared && Boolean(process.env.BACKUP_DATABASE_URL?.trim() && process.env.BACKUP_AGE_RECIPIENT?.trim());
  return { configured: dailyRunner || ageRunner, dailyRunner, ageRunner };
}

export async function getPlatformSystemSnapshot(actor: VerifiedPlatformActor, includeStorageDetails = false) {
  return companyTransaction(actor, "platform.system.health", async (tx) => {
    const [database] = await tx.$queryRaw<Array<{
      name: string; sizeBytes: string; activeConnections: number; maxConnections: number; waitingConnections: number; oldestTransactionSeconds: number | null;
    }>>`
      SELECT current_database() AS name,
        pg_database_size(current_database())::text AS "sizeBytes",
        (SELECT count(*)::int FROM pg_stat_activity WHERE datname = current_database() AND backend_type = 'client backend') AS "activeConnections",
        (SELECT setting::int FROM pg_settings WHERE name = 'max_connections') AS "maxConnections",
        (SELECT count(*)::int FROM pg_stat_activity WHERE datname = current_database() AND wait_event IS NOT NULL) AS "waitingConnections",
        (SELECT greatest(0, floor(extract(epoch FROM now() - min(xact_start))))::int FROM pg_stat_activity
          WHERE datname = current_database() AND xact_start IS NOT NULL AND state <> 'idle') AS "oldestTransactionSeconds"
    `;
    const [storageSummary] = await tx.$queryRaw<Array<{ usedBytes: string; fileCount: number; schools: number }>>`
      SELECT coalesce(sum(size_bytes), 0)::text AS "usedBytes", count(*)::int AS "fileCount",
        count(DISTINCT school_id)::int AS schools FROM file_assets WHERE lifecycle_status = 'ACTIVE'
    `;
    let storageDetails: {
      categories: Array<{ category: string; usedBytes: string; fileCount: number }>;
      largestSchools: Array<{ schoolId: string; schoolName: string; usedBytes: string; fileCount: number }>;
      byPlan: Array<{ planCode: string; schools: number; usedBytes: string; allowanceBytes: string | null }>;
      nearLimit: Array<{ schoolId: string; schoolName: string; usedBytes: string; allowanceBytes: string; utilizationPercent: number }>;
    } = { categories: [], largestSchools: [], byPlan: [], nearLimit: [] };
    if (includeStorageDetails) {
    const storageRows = await tx.$queryRaw<Array<{
      schoolId: string; schoolName: string; category: string; usedBytes: string; fileCount: number; planCode: string; allowanceBytes: string | null;
    }>>`
      WITH current_subscription AS (
        SELECT DISTINCT ON (sub.school_id) sub.school_id, plan.code AS plan_code,
          CASE WHEN plan_version.configuration #>> '{limits,storageBytes}' ~ '^[0-9]{1,18}$'
            THEN (plan_version.configuration #>> '{limits,storageBytes}') ELSE NULL END AS allowance_bytes
        FROM school_subscriptions sub JOIN plan_versions plan_version ON plan_version.id = sub.plan_version_id
        JOIN subscription_plans plan ON plan.id = plan_version.plan_id
        WHERE sub.status IN ('ACTIVE','TRIALING','GRACE_PERIOD')
        ORDER BY sub.school_id, sub.updated_at DESC, sub.id DESC
      )
      SELECT f.school_id::text AS "schoolId", school.name AS "schoolName", f.category::text AS category,
        sum(f.size_bytes)::text AS "usedBytes", count(*)::int AS "fileCount",
        coalesce(subscription.plan_code, 'Unassigned') AS "planCode", subscription.allowance_bytes AS "allowanceBytes"
      FROM file_assets f JOIN schools school ON school.id = f.school_id
      LEFT JOIN current_subscription subscription ON subscription.school_id = f.school_id
      WHERE f.lifecycle_status = 'ACTIVE'
      GROUP BY f.school_id, school.name, f.category, subscription.plan_code, subscription.allowance_bytes
      ORDER BY sum(f.size_bytes) DESC
    `;
    type SchoolStorage = { schoolId: string; schoolName: string; usedBytes: bigint; fileCount: number; planCode: string; allowanceBytes: bigint | null };
    const schoolStorage = new Map<string, SchoolStorage>();
    const categories = new Map<string, { usedBytes: bigint; fileCount: number }>();
    for (const row of storageRows) {
      const bytes = BigInt(row.usedBytes);
      const category = categories.get(row.category) ?? { usedBytes: 0n, fileCount: 0 };
      category.usedBytes += bytes; category.fileCount += row.fileCount; categories.set(row.category, category);
      const school = schoolStorage.get(row.schoolId) ?? {
        schoolId: row.schoolId, schoolName: row.schoolName, usedBytes: 0n, fileCount: 0,
        planCode: row.planCode, allowanceBytes: row.allowanceBytes === null ? null : BigInt(row.allowanceBytes),
      };
      school.usedBytes += bytes; school.fileCount += row.fileCount; schoolStorage.set(row.schoolId, school);
    }
    const schoolsByStorage = [...schoolStorage.values()].sort((left, right) => left.usedBytes === right.usedBytes ? 0 : left.usedBytes > right.usedBytes ? -1 : 1);
    const storage = {
      usedBytes: schoolsByStorage.reduce((sum, row) => sum + row.usedBytes, 0n).toString(),
      fileCount: storageRows.reduce((sum, row) => sum + row.fileCount, 0),
      schools: schoolStorage.size,
      categories: [...categories.entries()].map(([category, usage]) => ({ category, usedBytes: usage.usedBytes.toString(), fileCount: usage.fileCount })).sort((left, right) => {
        const leftBytes = BigInt(left.usedBytes); const rightBytes = BigInt(right.usedBytes);
        return leftBytes === rightBytes ? left.category.localeCompare(right.category) : leftBytes > rightBytes ? -1 : 1;
      }),
      largestSchools: schoolsByStorage.slice(0, 10).map((row) => ({ schoolId: row.schoolId, schoolName: row.schoolName, usedBytes: row.usedBytes.toString(), fileCount: row.fileCount })),
      byPlan: [...schoolStorage.values()].reduce((plans, school) => {
        const plan = plans.get(school.planCode) ?? { planCode: school.planCode, schools: 0, usedBytes: 0n, allowanceBytes: 0n, unlimited: false };
        plan.schools += 1; plan.usedBytes += school.usedBytes;
        if (school.allowanceBytes === null) plan.unlimited = true; else plan.allowanceBytes += school.allowanceBytes;
        plans.set(school.planCode, plan); return plans;
      }, new Map<string, { planCode: string; schools: number; usedBytes: bigint; allowanceBytes: bigint; unlimited: boolean }>()).values(),
    };
    const byPlan = [...storage.byPlan].map((row) => ({ ...row, usedBytes: row.usedBytes.toString(), allowanceBytes: row.unlimited ? null : row.allowanceBytes.toString() })).sort((left, right) => BigInt(left.usedBytes) > BigInt(right.usedBytes) ? -1 : 1);
    const schoolsNearStorageLimit = schoolsByStorage.filter((row) => row.allowanceBytes !== null && row.allowanceBytes > 0n && row.usedBytes * 100n >= row.allowanceBytes * 85n)
      .map((row) => ({ schoolId: row.schoolId, schoolName: row.schoolName, usedBytes: row.usedBytes.toString(), allowanceBytes: row.allowanceBytes!.toString(), utilizationPercent: Number((row.usedBytes * 1000n / row.allowanceBytes!) / 10n) }))
      .sort((left, right) => right.utilizationPercent - left.utilizationPercent).slice(0, 50);
      storageDetails = { categories: storage.categories, largestSchools: storage.largestSchools, byPlan, nearLimit: schoolsNearStorageLimit };
    }
    const [schools] = await tx.$queryRaw<Array<{ total: number; active: number; trial: number; suspended: number; branches: number }>>`
      SELECT count(*)::int AS total,
        count(*) FILTER (WHERE status::text = 'ACTIVE')::int AS active,
        count(*) FILTER (WHERE status::text = 'TRIAL')::int AS trial,
        count(*) FILTER (WHERE status::text = 'SUSPENDED')::int AS suspended,
        (SELECT count(*)::int FROM branches) AS branches
      FROM schools WHERE archived_at IS NULL
    `;
    const [migration] = await tx.$queryRaw<Array<{ applied: number | null; lastMigration: string | null; lastAppliedAt: Date | null }>>`
      SELECT applied_count AS applied, last_migration_name AS "lastMigration", last_applied_at AS "lastAppliedAt"
      FROM public.company_system_migration_summary()
    `;
    const {apiMetrics, errors: errorCounts} = await readTelemetry(tx);
    return {
      collectedAt: new Date().toISOString(),
      database: database ?? null,
      storage: { ...(storageSummary ?? { usedBytes: "0", fileCount: 0, schools: 0 }), ...storageDetails },
      schools: schools ?? { total: 0, active: 0, trial: 0, suspended: 0, branches: 0 },
      apiMetrics,
      errors: errorCounts,
      migrations: {
        applied: migration?.applied ?? null,
        lastMigration: migration?.lastMigration ?? null,
        lastAppliedAt: migration?.lastAppliedAt?.toISOString() ?? null,
        collectionSource: "Prisma migration ledger",
      },
    };
  });
}

async function readTelemetry(tx: Prisma.TransactionClient) {
    const [telemetry] = await tx.$queryRaw<Array<{ apiTable: string | null; errorTable: string | null }>>`
      SELECT to_regclass('public.platform_api_metrics')::text AS "apiTable",
        to_regclass('public.platform_application_errors')::text AS "errorTable"
    `;
    let apiMetrics = { requests24h: null as number | null, successes24h: null as number | null, failures24h: null as number | null, timeouts24h: null as number | null, averageMs: null as number | null };
    let errorCounts = { open: null as number | null, critical: null as number | null };
    if (telemetry?.apiTable) {
      const [row] = await tx.$queryRaw<Array<{ buckets: number; requests: number; successes: number; failures: number; timeouts: number; averageMs: number | null }>>`
        SELECT count(*)::int AS buckets, coalesce(sum(request_count), 0)::int AS requests,
          coalesce(sum(request_count) FILTER (WHERE status_category = 'SUCCESS'), 0)::int AS successes,
          coalesce(sum(request_count) FILTER (WHERE status_category <> 'SUCCESS'), 0)::int AS failures,
          coalesce(sum(request_count) FILTER (WHERE status_category = 'TIMEOUT'), 0)::int AS timeouts,
          CASE WHEN sum(request_count) > 0 THEN round(sum(duration_total_ms)::numeric / sum(request_count), 1)::float8 END AS "averageMs"
        FROM platform_api_metrics WHERE bucket_start >= now() - interval '24 hours'
      `;
      apiMetrics = row?.buckets ? { requests24h: row.requests, successes24h: row.successes, failures24h: row.failures, timeouts24h: row.timeouts, averageMs: row.averageMs } : { requests24h: null, successes24h: null, failures24h: null, timeouts24h: null, averageMs: null };
    }
    if (telemetry?.errorTable) {
      const [row] = await tx.$queryRaw<Array<{ total: number; open: number; critical: number }>>`
        SELECT count(*)::int AS total,
          count(*) FILTER (WHERE status NOT IN ('RESOLVED','IGNORED'))::int AS open,
          count(*) FILTER (WHERE severity = 'CRITICAL' AND status NOT IN ('RESOLVED','IGNORED'))::int AS critical
        FROM platform_application_errors
      `;
      errorCounts = row?.total ? { open: row.open, critical: row.critical } : { open: null, critical: null };
    }
    return { apiMetrics, errors: errorCounts };
}

export function getSystemTelemetry(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.operations.view_logs", readTelemetry);
}

export function getPlatformSecuritySummary(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.security.monitor", async (tx) => {
    const [summary] = await tx.$queryRaw<Array<{
      admins: number; partners: number; suspended: number; enrolledMfa: number; activeAdminSessions: number; recentAdminSessions: number;
    }>>`SELECT admins, partners, suspended, enrolled_mfa AS "enrolledMfa",
      active_admin_sessions AS "activeAdminSessions", recent_admin_sessions AS "recentAdminSessions"
      FROM public.company_system_security_summary()`;
    return {
      accounts: { admins: summary?.admins ?? 0, partners: summary?.partners ?? 0, suspended: summary?.suspended ?? 0, enrolledMfa: summary?.enrolledMfa ?? 0 },
      sessions: { activeAdminSessions: summary?.activeAdminSessions ?? 0, recentAdminSessions: summary?.recentAdminSessions ?? 0 },
    };
  });
}

export function getPlatformSystemSettings(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.configuration.manage", async (tx) => {
    const rows = await tx.$queryRaw<Array<{ key: string; value: unknown; version: number; updatedAt: Date }>>`
      SELECT key, value, version, updated_at AS "updatedAt" FROM platform_system_settings ORDER BY key
    `;
    const versions = await tx.$queryRaw<Array<{ key: string; version: number; value: unknown; reason: string; actorId: string; createdAt: Date }>>`
      SELECT v.key, v.version, v.value, v.reason, v.actor_id::text AS "actorId", v.created_at AS "createdAt"
      FROM platform_system_setting_versions v
      ORDER BY v.created_at DESC LIMIT 50
    `;
    return { items: rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() })), versions: versions.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) };
  });
}

async function listInfrastructureBackupManifests() {
  const rootConfig = process.env.BACKUP_ROOT?.trim();
  if (!rootConfig) return { configured: false, records: [] as Array<Record<string, unknown>>, detail: "BACKUP_ROOT is not configured in this web runtime." };
  try {
    const root = await realpath(resolve(rootConfig));
    const dailyRoot = await realpath(resolve(root, "daily"));
    const dailyRelative = relative(root, dailyRoot);
    if (dailyRelative.startsWith(".." + sep) || dailyRelative === ".." || dailyRelative === "") {
      return { configured: true, records: [] as Array<Record<string, unknown>>, detail: "The configured backup directory is outside its authorized root." };
    }
    const entries = await readdir(dailyRoot, { withFileTypes: true });
    const directories = entries.filter((entry) => entry.isDirectory() && /^\d{8}T\d{6}Z$/.test(entry.name))
      .sort((left, right) => right.name.localeCompare(left.name)).slice(0, 100);
    const records = await Promise.all(directories.map(async (entry) => {
      const directory = await realpath(resolve(dailyRoot, entry.name));
      const insideRoot = relative(root, directory);
      if (insideRoot.startsWith(".." + sep) || insideRoot === "..") return null;
      const [manifestFile, databaseArchive, storageArchive, checksumManifest] = await Promise.all([
        lstat(resolve(directory, "manifest.json")).catch(() => null),
        lstat(resolve(directory, "postgres.dump.enc")).catch(() => null),
        lstat(resolve(directory, "storage.tar.gz.enc")).catch(() => null),
        lstat(resolve(directory, "SHA256SUMS")).catch(() => null),
      ]);
      const manifestText = manifestFile?.isFile() && manifestFile.size <= 65_536
        ? await readFile(resolve(directory, "manifest.json"), "utf8").catch(() => null)
        : null;
      let manifest: Record<string, unknown> | null = null;
      if (manifestText) {
        try {
          const parsed: unknown = JSON.parse(manifestText);
          if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) manifest = parsed as Record<string, unknown>;
        } catch { manifest = null; }
      }
      const complete = Boolean(databaseArchive?.isFile() && databaseArchive.size > 0 && storageArchive?.isFile() && storageArchive.size > 0 && checksumManifest?.isFile() && checksumManifest.size > 0);
      const restoreVerified = complete && manifest?.verified === true;
      return {
        id: entry.name,
        storageReference: `daily/${entry.name}`,
        timestamp: typeof manifest?.timestamp === "string" ? manifest.timestamp : entry.name,
        status: restoreVerified ? "RESTORE_VERIFIED" : complete ? "VERIFICATION_PENDING" : "INCOMPLETE",
        verified: restoreVerified,
        databaseBytes: databaseArchive?.size ?? null,
        storageBytes: storageArchive?.size ?? null,
        manifestAvailable: manifest !== null,
        verificationSource: "Existing isolated infrastructure restore manifest",
      };
    }));
    return { configured: true, records: records.filter((record): record is NonNullable<typeof record> => Boolean(record)), detail: "Read-only manifest metadata from BACKUP_ROOT/daily. File contents and credentials are not accessed." };
  } catch {
    return { configured: true, records: [] as Array<Record<string, unknown>>, detail: "The configured backup directory is unavailable to this web runtime." };
  }
}

export function updatePlatformSystemSettings(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = z.object({ key: settingKeySchema, value: z.unknown(), reason: z.string().trim().min(8).max(500) }).strict().safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Invalid system settings update.", "INVALID_INPUT");
  const value = requireAuthorizedSetting(parsed.data.key, parsed.data.value);
  const reason = sanitizeAdminText(parsed.data.reason);
  return companyTransaction(actor, "platform.configuration.manage", async (tx, membershipId) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended('platform-setting:' || ${parsed.data.key}, 0))`;
    const [existing] = await tx.$queryRaw<Array<{ version: number }>>`
      SELECT version FROM platform_system_settings WHERE key = ${parsed.data.key} FOR UPDATE
    `;
    const nextVersion = (existing?.version ?? 0) + 1;
    await tx.$executeRaw`
      INSERT INTO platform_system_settings(key, value, version, updated_by, updated_at)
      VALUES (${parsed.data.key}, ${JSON.stringify(value)}::jsonb, ${nextVersion}, ${actor.userId}::uuid, now())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, version = EXCLUDED.version,
        updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at
    `;
    await tx.$executeRaw`
      INSERT INTO platform_system_setting_versions(key, version, value, reason, actor_id)
      VALUES (${parsed.data.key}, ${nextVersion}, ${JSON.stringify(value)}::jsonb, ${reason}, ${actor.userId}::uuid)
    `;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "platform.system_setting.updated", entityType: "PlatformSystemSetting", entityId: parsed.data.key,
      metadata: { version: nextVersion, reason, fields: Object.keys(value).slice(0, 40) },
    });
    return { key: parsed.data.key, version: nextVersion, saved: true };
  });
}

export async function listPlatformBackupCenter(actor: VerifiedPlatformActor) {
  const database = await companyTransaction(actor, "platform.operations.view_backups", async (tx) => {
    const schedules = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT id, name, backup_type AS "backupType", source, destination_ref AS "destinationRef", frequency,
        schedule_time AS "scheduleTime", schedule_expression AS "scheduleExpression", timezone, retention_days AS "retentionDays",
        compression_enabled AS "compressionEnabled", protected_storage AS "protectedStorage",
        failure_notification_enabled AS "failureNotificationEnabled", enabled,
        verification_required AS "verificationRequired", created_at AS "createdAt"
      FROM platform_backup_schedules ORDER BY created_at DESC LIMIT 100
    `;
    const records = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT r.id, r.backup_type AS "backupType", r.status,
        (r.status = 'VERIFIED' AND r.integrity_verified_at IS NOT NULL AND r.restore_verified_at IS NOT NULL
          AND r.checksum_sha256 IS NOT NULL AND (r.retention_until IS NULL OR r.retention_until > now())) AS eligible,
        r.size_bytes::text AS "sizeBytes",  r.safe_failure_summary AS "failureSummary",
        r.started_at AS "startedAt", r.completed_at AS "completedAt", r.integrity_verified_at AS "integrityVerifiedAt",
        r.restore_verified_at AS "restoreVerifiedAt", r.retention_until AS "retentionUntil", s.name AS "scheduleName"
      FROM platform_backup_records r LEFT JOIN platform_backup_schedules s ON s.id = r.schedule_id
      ORDER BY r.started_at DESC LIMIT 100
    `;
    const provider = backupRunnerConfiguration();
    return {
      schedules,
      records,
      runner: {
        configured: provider.configured,
        executionProvider: "infrastructure/scripts/backup.sh or backup-vps.sh",
        detail: provider.configured
          ? "An existing encrypted backup script has configuration present. This web app cannot confirm host cron execution or worker heartbeat; schedule activation remains blocked until a scheduler reports its health."
          : "Encrypted backup configuration is unavailable. Configure BACKUP_ROOT and STORAGE_ROOT plus BACKUP_ENCRYPTION_PASSPHRASE for backup.sh, or BACKUP_DATABASE_URL and BACKUP_AGE_RECIPIENT for backup-vps.sh.",
      },
    };
  });
  return { ...database, infrastructureManifests: await listInfrastructureBackupManifests() };
}

export function createPlatformBackupSchedule(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = backupScheduleSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Invalid backup schedule.", "INVALID_INPUT");
  if (parsed.data.enabled) {
    throw new PlatformReportingError("Automatic scheduling is not enabled until the isolated backup scheduler is deployed and reporting a heartbeat.", "INVALID_INPUT");
  }
  return companyTransaction(actor, "platform.configuration.manage", async (tx, membershipId) => {
    const [row] = await tx.$queryRaw<Array<{ id: string; createdAt: Date }>>`
      INSERT INTO platform_backup_schedules(name, backup_type, source, destination_ref, frequency, schedule_time,
        schedule_expression, timezone, retention_days, compression_enabled, protected_storage,
        failure_notification_enabled, enabled, verification_required, created_by)
      VALUES (${parsed.data.name}, ${parsed.data.backupType}, ${parsed.data.source}, ${parsed.data.destinationRef},
        ${parsed.data.frequency}, ${parsed.data.scheduleTime}, ${parsed.data.scheduleExpression || null}, ${parsed.data.timezone},
        ${parsed.data.retentionDays}, ${parsed.data.compressionEnabled}, ${parsed.data.protectedStorage},
        ${parsed.data.failureNotificationEnabled}, false, true, ${actor.userId}::uuid)
      RETURNING id, created_at AS "createdAt"
    `;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "platform.backup_schedule.drafted", entityType: "PlatformBackupSchedule", entityId: row?.id ?? null,
      metadata: { name: parsed.data.name, backupType: parsed.data.backupType, frequency: parsed.data.frequency },
    });
    return { id: row?.id, status: "DRAFT", createdAt: row?.createdAt.toISOString() };
  });
}

export function listPlatformRestoreCenter(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.operations.view_backups", async (tx) => {
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT r.id, r.backup_id AS "backupId", b.backup_type AS "backupType", b.status AS "backupStatus",
        r.scope, r.school_id AS "schoolId", s.name AS "schoolName", r.target_environment AS "targetEnvironment",
        r.reason, r.impact_preview AS "impactPreview", r.status, r.created_at AS "createdAt",
        r.verified_at AS "verifiedAt"
      FROM platform_restore_requests r JOIN platform_backup_records b ON b.id = r.backup_id
      LEFT JOIN schools s ON s.id = r.school_id ORDER BY r.created_at DESC LIMIT 100
    `;
    return { requests: rows, executionEnabled: false, note: "This center records an isolated recovery plan only. Production restore execution is intentionally disabled." };
  });
}

export function createPlatformRestorePlan(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = restoreRequestSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Invalid recovery plan.", "INVALID_INPUT");
  const reason = sanitizeAdminText(parsed.data.reason);
  return companyTransaction(actor, "platform.operations.view_backups", async (tx, membershipId) => {
    if (!await hasCompanyPermission(tx, actor, "platform.configuration.manage")) {
      throw new PlatformReportingError("Configuration access is required to prepare a recovery plan.", "FORBIDDEN");
    }
    const [backup] = await tx.$queryRaw<Array<{ id: string; status: string; backupType: string }>>`
      SELECT id, status, backup_type AS "backupType" FROM platform_backup_records WHERE id = ${parsed.data.backupId}::uuid
        AND integrity_verified_at IS NOT NULL AND restore_verified_at IS NOT NULL AND checksum_sha256 IS NOT NULL
        AND (retention_until IS NULL OR retention_until > now()) FOR SHARE
    `;
    if (!backup || backup.status !== "VERIFIED") {
      throw new PlatformReportingError("A restore plan can only use a backup that has passed integrity and isolated restore verification.", "INVALID_INPUT");
    }
    const impactPreview = { dataWillBeModified: false, executionEnabled: false, scope: parsed.data.scope, affectedSchoolId: parsed.data.schoolId };
    const [request] = await tx.$queryRaw<Array<{ id: string; createdAt: Date }>>`
      INSERT INTO platform_restore_requests(backup_id, scope, school_id, target_environment, reason, impact_preview, requested_by)
      VALUES (${parsed.data.backupId}::uuid, ${parsed.data.scope}, ${parsed.data.schoolId}::uuid,
        ${parsed.data.targetEnvironment}, ${reason}, ${JSON.stringify(impactPreview)}::jsonb, ${actor.userId}::uuid)
      RETURNING id, created_at AS "createdAt"
    `;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "platform.restore.plan_created", entityType: "PlatformRestoreRequest", entityId: request?.id ?? null,
      metadata: { backupId: backup.id, scope: parsed.data.scope, schoolId: parsed.data.schoolId, targetEnvironment: parsed.data.targetEnvironment },
    });
    return { id: request?.id, status: "PLANNED", impactPreview };
  });
}

export function listPlatformReleaseRecords(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.mobile.view", async (tx) => {
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT id, version, title, source_revision AS "sourceRevision", environment, status, release_notes AS "releaseNotes",
        migration_required AS "migrationRequired", application_compatibility AS "applicationCompatibility",
        known_issues AS "knownIssues", created_at AS "createdAt", deployed_at AS "deployedAt", verified_at AS "verifiedAt"
      FROM platform_release_records ORDER BY created_at DESC LIMIT 100
    `;
    return { releases: rows, deploymentEnabled: false };
  });
}

export function listPlatformSystemAlertRules(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.operations.manage_alerts", async (tx) => {
    const rules = await tx.$queryRaw<Array<{
      key: string; name: string; metric: string; threshold: string | null; durationSeconds: number;
      cooldownSeconds: number; severity: string; enabled: boolean; updatedAt: Date;
    }>>`
      SELECT key, name, metric, threshold::text AS threshold, duration_seconds AS "durationSeconds",
        cooldown_seconds AS "cooldownSeconds", severity, enabled, updated_at AS "updatedAt"
      FROM platform_system_alert_rules
      ORDER BY CASE severity WHEN 'CRITICAL' THEN 0 WHEN 'ERROR' THEN 1 WHEN 'WARNING' THEN 2 ELSE 3 END, name
    `;
    return rules.map((rule) => ({ ...rule, updatedAt: rule.updatedAt.toISOString() }));
  });
}

export function listPlatformApplicationErrors(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.operations.view_logs", async (tx) => {
    const rows = await tx.$queryRaw<Array<{
      id: string; service: string; module: string; severity: string; safeMessage: string; environment: string;
      applicationVersion: string | null; status: string; occurrenceCount: number; firstSeenAt: Date;
      lastSeenAt: Date; resolutionNotes: string | null;
    }>>`
      SELECT id, service, module, severity, safe_message AS "safeMessage", environment,
        application_version AS "applicationVersion", status, occurrence_count AS "occurrenceCount",
        first_seen_at AS "firstSeenAt", last_seen_at AS "lastSeenAt", resolution_notes AS "resolutionNotes"
      FROM platform_application_errors
      ORDER BY CASE severity WHEN 'CRITICAL' THEN 0 WHEN 'ERROR' THEN 1 WHEN 'WARNING' THEN 2 ELSE 3 END,
        last_seen_at DESC LIMIT 200
    `;
    return rows.map((row) => ({ ...row, firstSeenAt: row.firstSeenAt.toISOString(), lastSeenAt: row.lastSeenAt.toISOString() }));
  });
}

export function updatePlatformApplicationError(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = applicationErrorUpdateSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Invalid incident update.", "INVALID_INPUT");
  const resolutionNotes = parsed.data.resolutionNotes ? sanitizeAdminText(parsed.data.resolutionNotes, 1000) : null;
  return companyTransaction(actor, "platform.operations.view_logs", async (tx, membershipId) => {
    if (!await hasCompanyPermission(tx, actor, "platform.incidents.manage")) {
      throw new PlatformReportingError("Incident management access is required.", "FORBIDDEN");
    }
    const [updated] = await tx.$queryRaw<Array<{ id: string; status: string }>>`
      UPDATE platform_application_errors SET status = ${parsed.data.status},
        resolution_notes = coalesce(${resolutionNotes}, resolution_notes)
      WHERE id = ${parsed.data.id}::uuid RETURNING id, status
    `;
    if (!updated) throw new PlatformReportingError("Application incident not found.", "INVALID_INPUT");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "platform.application_error.status_updated", entityType: "PlatformApplicationError", entityId: updated.id,
      metadata: { status: updated.status, hasResolutionNotes: Boolean(resolutionNotes) },
    });
    return { id: updated.id, status: updated.status };
  });
}

export function updatePlatformSystemAlertRule(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = systemAlertRuleSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Invalid alert rule settings.", "INVALID_INPUT");
  return companyTransaction(actor, "platform.operations.manage_alerts", async (tx, membershipId) => {
    const [updated] = await tx.$queryRaw<Array<{ key: string; enabled: boolean; updatedAt: Date }>>`
      UPDATE platform_system_alert_rules SET threshold = ${parsed.data.threshold}, duration_seconds = ${parsed.data.durationSeconds},
        cooldown_seconds = ${parsed.data.cooldownSeconds}, updated_by = ${actor.userId}::uuid, updated_at = now()
      WHERE key = ${parsed.data.key} RETURNING key, enabled, updated_at AS "updatedAt"
    `;
    if (!updated) throw new PlatformReportingError("Alert rule not found.", "INVALID_INPUT");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
    action: "platform.system_alert_rule.updated", entityType: "PlatformSystemAlertRule", entityId: updated.key,
      metadata: { thresholdChanged: true, durationSeconds: parsed.data.durationSeconds, cooldownSeconds: parsed.data.cooldownSeconds, enabled: updated.enabled, reason: sanitizeAdminText(parsed.data.reason) },
    });
    return { key: updated.key, updated: true, enabled: updated.enabled };
  });
}

export function createPlatformReleaseDraft(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = releaseSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Invalid release record.", "INVALID_INPUT");
  const releaseNotes = sanitizeAdminText(parsed.data.releaseNotes, 10_000);
  return companyTransaction(actor, "platform.mobile.manage_releases", async (tx, membershipId) => {
    const [release] = await tx.$queryRaw<Array<{ id: string; createdAt: Date }>>`
      INSERT INTO platform_release_records(version, title, source_revision, environment, status, release_notes,
        migration_required, application_compatibility, known_issues, created_by)
      VALUES (${parsed.data.version}, ${sanitizeAdminText(parsed.data.title, 180)}, ${parsed.data.sourceRevision || null}, ${parsed.data.environment},
        'DRAFT', ${releaseNotes}, ${parsed.data.migrationRequired},
        ${JSON.stringify(parsed.data.applicationCompatibility.map((value) => sanitizeAdminText(value, 80)))}::jsonb,
        ${JSON.stringify(parsed.data.knownIssues.map((value) => sanitizeAdminText(value, 500)))}::jsonb, ${actor.userId}::uuid)
      RETURNING id, created_at AS "createdAt"
    `;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "platform.release.draft_created", entityType: "PlatformReleaseRecord", entityId: release?.id ?? null,
      metadata: { version: parsed.data.version, environment: parsed.data.environment, migrationRequired: parsed.data.migrationRequired },
    });
    return { id: release?.id, status: "DRAFT", verified: false };
  });
}

export async function getPlatformIntegrationStatus(actor: VerifiedPlatformActor) {
  const env = getServerEnv();
  const backupProvider = backupRunnerConfiguration();
  const core = await companyTransaction(actor, "platform.system.health", async (tx) => {
    const [storage] = await tx.$queryRaw<Array<{ fileAssetCount: number }>>`SELECT count(*)::int AS "fileAssetCount" FROM file_assets WHERE lifecycle_status = 'ACTIVE'`;
    const [pool] = await tx.$queryRaw<Array<{ available: boolean }>>`SELECT true AS available`;
    return { fileAssetCount: storage?.fileAssetCount ?? 0, postgres: pool?.available ?? false };
  });
  return {
    checkedAt: new Date().toISOString(),
    integrations: [
      { key: "postgresql", name: "PostgreSQL", category: "Database", status: core.postgres ? "CONNECTED" : "UNKNOWN", detail: "Application database connection is available; credentials are not exposed." },
      { key: "redis", name: "Redis and BullMQ", category: "Queue and cache", status: env.REDIS_URL ? "CONFIGURED_UNVERIFIED" : "NOT_CONFIGURED", detail: env.REDIS_URL ? "Redis is configured. Live queue depth and worker heartbeat require the job collector." : "REDIS_URL is not configured." },
      { key: "storage", name: "Application file storage", category: "Storage", status: env.STORAGE_ROOT ? "CONFIGURED" : "NOT_CONFIGURED", detail: `${core.fileAssetCount.toLocaleString()} active file metadata records. Physical capacity requires a host collector.` },
      { key: "backup", name: "Encrypted backup runner", category: "Backup", status: backupProvider.configured ? "CONFIGURED_UNVERIFIED" : "NOT_CONFIGURED", detail: "Existing host backup script configuration is checked without reading secrets. Execution and isolated restore evidence are shown separately." },
      { key: "billing", name: "Subscription payment provider", category: "Payments", status: env.BILLING_GATEWAY_ENABLED === "true" ? "CONFIGURED_UNVERIFIED" : "DISABLED", detail: "The active gateway setting is reported without provider credentials." },
      { key: "communications", name: "Communication delivery", category: "Communication", status: env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "true" ? "CONFIGURED_UNVERIFIED" : "DISABLED", detail: "Live delivery setting only; no test message is sent." },
      { key: "domains", name: "Domain provisioning", category: "Applications", status: env.DOMAIN_PROVISIONING_ENABLED === "true" ? "CONFIGURED_UNVERIFIED" : "DISABLED", detail: "Automated domain provider status requires a provider health check." },
    ],
  };
}

export function normalizeSystemError(input: { message: string; service: string; module: string; severity: "INFORMATION" | "WARNING" | "ERROR" | "CRITICAL"; environment: string; applicationVersion?: string }) {
  const safeMessage = input.message
    .replace(/(?:postgres(?:ql)?:\/\/|redis(?:s)?:\/\/)[^\s]+/gi, "[connection reference redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redacted]")
    .replace(/\b(?:bearer\s+)?[A-Za-z0-9_-]{32,}\b/gi, "[token redacted]")
    .replace(/(password|secret|token|api[_ -]?key)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
    .slice(0, 500);
  return { ...input, safeMessage, fingerprint: createHash("sha256").update(`${input.service}:${input.module}:${input.severity}:${safeMessage}`).digest("hex") };
}
