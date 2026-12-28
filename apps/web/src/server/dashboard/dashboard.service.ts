import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import type { VerifiedSchoolActor } from "@arclivo/permissions/server";
import {
  dashboardCacheKey,
  invalidateSchoolDashboardCache,
} from "@arclivo/cache";
import { z } from "zod";
import { formatQuantityMilli } from "@arclivo/operations/inventory";
import { calculateStudentAttendanceFromCounts } from "@arclivo/attendance/students";
import type { StudentAttendanceStatus } from "@arclivo/attendance/types";
import { resolveEffectiveAttendancePolicyInTx } from "@/server/attendance/attendance-auth";
import { getLocalClockInTimezone } from "@/server/workspace/portal-time";
import {
  dashboardPresetRegistry,
  getDashboardPresetDefinition,
  getPermittedAvailableWidgets,
  resolveDefaultPresetKey,
  resolvePermittedDashboardLayout,
  type DashboardPresetKey,
  type DashboardPresetWidgetItem,
} from "@/features/dashboard-widgets/dashboard-presets";
import {
  dashboardWidgetRegistry,
  getDashboardWidgetDefinition,
  isWidgetPermittedForSubject,
  type DashboardWidgetDefinition,
  type WidgetSize,
} from "@/features/dashboard-widgets/widget-registry";
import {
  resolveAvailableQuickActions,
  type QuickActionDefinition,
} from "@/features/dashboard-widgets/quick-actions";
import {
  resolveSchoolWorkspaceContext,
  type ResolvedSchoolWorkspaceReady,
} from "@/server/workspace/workspace.service";

export class DashboardServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "DashboardServiceError";
  }
}

export const dashboardDateFilterPresets = [
  "today",
  "yesterday",
  "this_week",
  "this_month",
  "previous_month",
  "current_session",
  "custom",
] as const;

export type DashboardDateFilterPreset = (typeof dashboardDateFilterPresets)[number];

export interface ResolvedDateRange {
  preset: DashboardDateFilterPreset;
  label: string;
  timezone: string;
  startDate: Date;
  endDate: Date;
  startIso: string;
  endIso: string;
  cacheKey: string;
}

export type MetricResult =
  | {
      status: "AVAILABLE";
      value: number;
      displayValue?: string;
      unit?: string;
      trendPercent?: number;
      trendDirection?: "up" | "down" | "neutral";
      calculatedAt: string;
      dateFilterApplied: boolean;
      subtitle?: string;
      definition: string;
      chartData?: Array<Record<string, string | number>>;
      items?: Array<Record<string, unknown>>;
      meta?: Record<string, unknown>;
    }
  | {
      status: "UNAVAILABLE" | "ERROR";
      reason: string;
      calculatedAt: string;
      definition?: string;
    };

export interface RenderedDashboardWidget {
  widgetKey: string;
  title: string;
  description: string;
  category: DashboardWidgetDefinition["category"];
  kind: DashboardWidgetDefinition["kind"];
  implementationStatus: DashboardWidgetDefinition["implementationStatus"];
  supportsDateFilter: boolean;
  supportedScope: DashboardWidgetDefinition["supportedScope"];
  size: WidgetSize;
  supportedSizes: readonly WidgetSize[];
  order: number;
  visible: boolean;
  metric: MetricResult;
}

export interface DashboardPayload {
  presetKey: DashboardPresetKey;
  presetLabel: string;
  isCustomized: boolean;
  dateRange: Omit<ResolvedDateRange, "startDate" | "endDate">;
  availablePresets: Array<{
    key: DashboardPresetKey;
    label: string;
    description: string;
  }>;
  widgets: RenderedDashboardWidget[];
  availableCatalog: Array<{
    key: string;
    title: string;
    description: string;
    category: DashboardWidgetDefinition["category"];
    implementationStatus: DashboardWidgetDefinition["implementationStatus"];
    defaultSize: WidgetSize;
    supportedSizes: readonly WidgetSize[];
  }>;
  quickActions: QuickActionDefinition[];
}

function getCacheEnvironment(): "development" | "test" | "production" {
  if (process.env.NODE_ENV === "production") return "production";
  if (process.env.NODE_ENV === "test") return "test";
  return "development";
}

function getZonedYmd(date: Date, timezone: string): { year: number; month: number; day: number; weekday: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    }).formatToParts(date);
    const year = Number(parts.find((p) => p.type === "year")?.value ?? date.getUTCFullYear());
    const month = Number(parts.find((p) => p.type === "month")?.value ?? date.getUTCMonth() + 1);
    const day = Number(parts.find((p) => p.type === "day")?.value ?? date.getUTCDate());
    const wdStr = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
    const wdMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    return { year, month, day, weekday: wdMap[wdStr] ?? 1 };
  } catch {
    const wd = date.getUTCDay() === 0 ? 7 : date.getUTCDay();
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      weekday: wd,
    };
  }
}

export function resolveDashboardDateRange(input: {
  preset?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  timezone: string;
  currentSessionStart?: string | null;
  currentSessionEnd?: string | null;
  now?: Date;
}): ResolvedDateRange {
  const now = input.now ?? new Date();
  const tz = input.timezone || "UTC";
  const presetCandidate = dashboardDateFilterPresets.includes(
    input.preset as DashboardDateFilterPreset,
  )
    ? (input.preset as DashboardDateFilterPreset)
    : "this_month";

  const { year, month, day, weekday } = getZonedYmd(now, tz);
  const utcDayStart = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  const utcDayEnd = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));

  let start = utcDayStart(year, month, 1);
  let end = utcDayEnd(year, month, day);
  let label = "This month";
  let effectivePreset: DashboardDateFilterPreset = presetCandidate;

  switch (presetCandidate) {
    case "today": {
      start = utcDayStart(year, month, day);
      end = utcDayEnd(year, month, day);
      label = "Today";
      break;
    }
    case "yesterday": {
      const yDate = new Date(Date.UTC(year, month - 1, day - 1));
      start = utcDayStart(yDate.getUTCFullYear(), yDate.getUTCMonth() + 1, yDate.getUTCDate());
      end = utcDayEnd(yDate.getUTCFullYear(), yDate.getUTCMonth() + 1, yDate.getUTCDate());
      label = "Yesterday";
      break;
    }
    case "this_week": {
      const monday = new Date(Date.UTC(year, month - 1, day - (weekday - 1)));
      start = utcDayStart(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate());
      end = utcDayEnd(year, month, day);
      label = "This week";
      break;
    }
    case "previous_month": {
      const prevStart = new Date(Date.UTC(year, month - 2, 1));
      const prevEnd = new Date(Date.UTC(year, month - 1, 0));
      start = utcDayStart(prevStart.getUTCFullYear(), prevStart.getUTCMonth() + 1, 1);
      end = utcDayEnd(prevEnd.getUTCFullYear(), prevEnd.getUTCMonth() + 1, prevEnd.getUTCDate());
      label = "Previous month";
      break;
    }
    case "current_session": {
      if (input.currentSessionStart && input.currentSessionEnd) {
        const s = new Date(input.currentSessionStart);
        const e = new Date(input.currentSessionEnd);
        if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e >= s) {
          start = s;
          end = e;
          label = "Current academic session";
          break;
        }
      }
      effectivePreset = "this_month";
      label = "This month";
      break;
    }
    case "custom": {
      if (input.startDate && input.endDate) {
        const s = new Date(input.startDate);
        const e = new Date(input.endDate);
        if (
          !Number.isNaN(s.getTime()) &&
          !Number.isNaN(e.getTime()) &&
          e >= s &&
          e.getTime() - s.getTime() <= 366 * 86_400_000
        ) {
          start = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate(), 0, 0, 0, 0));
          end = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate(), 23, 59, 59, 999));
          label = `${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`;
          break;
        }
      }
      effectivePreset = "this_month";
      label = "This month";
      break;
    }
    case "this_month":
    default: {
      start = utcDayStart(year, month, 1);
      end = utcDayEnd(year, month, day);
      label = "This month";
      break;
    }
  }

  return {
    preset: effectivePreset,
    label,
    timezone: tz,
    startDate: start,
    endDate: end,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    cacheKey: `${effectivePreset}_${start.toISOString().slice(0, 10)}_${end.toISOString().slice(0, 10)}`,
  };
}

let lazyRedisClient: {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", ttlSeconds: number): Promise<"OK" | null>;
  del(...keys: string[]): Promise<number>;
  scan(cursor: string, ...args: string[]): Promise<[string, string[]]>;
} | null | undefined;

async function getOptionalRedisClient() {
  if (lazyRedisClient !== undefined) return lazyRedisClient;
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    lazyRedisClient = null;
    return null;
  }
  try {
    const ioredis = await import("ioredis");
    const RedisCtor = (ioredis as { default?: new (...args: unknown[]) => unknown }).default ?? (ioredis as unknown as new (...args: unknown[]) => unknown);
    const client = new (RedisCtor as new (url: string, opts: Record<string, unknown>) => typeof lazyRedisClient)(
      redisUrl,
      { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 800 },
    );
    lazyRedisClient = client ?? null;
    return lazyRedisClient;
  } catch {
    lazyRedisClient = null;
    return null;
  }
}

export async function invalidateDashboardCacheForSchool(schoolId: string): Promise<number> {
  const redis = await getOptionalRedisClient();
  if (!redis) return 0;
  try {
    return await invalidateSchoolDashboardCache(redis, getCacheEnvironment(), schoolId);
  } catch {
    return 0;
  }
}

function buildPermissionScopeHash(workspace: ResolvedSchoolWorkspaceReady): string {
  const payload = JSON.stringify({
    perms: [...workspace.context.permissions].sort(),
    schoolPerms: [...workspace.context.schoolWidePermissions].sort(),
    branches: [...workspace.context.authorizedBranchIds].sort(),
    features: [...workspace.context.enabledFeatures].sort(),
    policyVersion: workspace.context.policyVersion,
  });
  return createHash("sha256").update(payload).digest("hex").slice(0, 24);
}

function resolveBranchScopeSqlCondition(
  workspace: ResolvedSchoolWorkspaceReady,
  columnExpr: string,
  includeNullSchoolWide: boolean,
): { mode: "ALL_SCHOOL" | "SINGLE" | "SUBSET" | "EMPTY"; branchIds: string[]; includeNullSchoolWide: boolean } {
  if (workspace.context.branchScopeMode === "SINGLE_BRANCH" && workspace.context.branchId) {
    return {
      mode: "SINGLE",
      branchIds: [workspace.context.branchId],
      includeNullSchoolWide,
    };
  }
  if (workspace.context.hasSchoolWideAccess && workspace.context.permissions.includes("school.workspace.view_all_branches")) {
    return { mode: "ALL_SCHOOL", branchIds: workspace.context.authorizedBranchIds, includeNullSchoolWide };
  }
  if (workspace.context.authorizedBranchIds.length === 0) {
    return { mode: workspace.context.hasSchoolWideAccess ? "ALL_SCHOOL" : "EMPTY", branchIds: [], includeNullSchoolWide };
  }
  void columnExpr;
  return {
    mode: "SUBSET",
    branchIds: workspace.context.authorizedBranchIds,
    includeNullSchoolWide,
  };
}

function formatBytesHuman(bytes: bigint): string {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "0 MB";
  if (num >= 1024 ** 3) return `${(num / 1024 ** 3).toFixed(2)} GB`;
  if (num >= 1024 ** 2) return `${(num / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(num / 1024))} KB`;
}

async function computeWidgetMetric(
  tx: Prisma.TransactionClient,
  workspace: ResolvedSchoolWorkspaceReady,
  widget: DashboardWidgetDefinition,
  dateRange: ResolvedDateRange,
  schoolToday: string,
): Promise<MetricResult> {
  const nowIso = new Date().toISOString();
  const schoolId = workspace.context.schoolId;

  if (widget.implementationStatus === "PLANNED") {
    return {
      status: "UNAVAILABLE",
      reason: `Pending module release: ${widget.emptyLabel}`,
      calculatedAt: nowIso,
      definition: widget.description,
    };
  }

  try {
    switch (widget.key) {
      case "school.profile_overview": {
        const [school, profile, website] = await Promise.all([
          tx.school.findUnique({ where: { id: schoolId }, select: { name: true, schoolCode: true } }),
          tx.schoolProfile.findUnique({ where: { schoolId } }),
          tx.website.findUnique({ where: { schoolId }, select: { publicationStatus: true } }),
        ]);
        const checks = [
          Boolean(school?.name),
          Boolean(school?.schoolCode),
          Boolean(profile?.logoAssetId),
          Boolean(profile?.legalName || profile?.educationBoard),
          Boolean(profile?.email || profile?.phone),
          Boolean(website),
        ];
        const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
        return {
          status: "AVAILABLE",
          value: pct,
          displayValue: `${pct}%`,
          unit: "%",
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${checks.filter(Boolean).length} of ${checks.length} core school profile milestones verified`,
          definition: "Percentage of core school identity, logo branding, contacts, and portal setup completed.",
        };
      }

      case "school.branch_count": {
        const count =
          workspace.context.branchScopeMode === "SINGLE_BRANCH" && workspace.currentBranch
            ? 1
            : workspace.authorizedBranches.length;
        return {
          status: "AVAILABLE",
          value: count,
          displayValue: String(count),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle:
            workspace.context.branchScopeMode === "SINGLE_BRANCH" && workspace.currentBranch
              ? `Viewing branch: ${workspace.currentBranch.name}`
              : `${workspace.authorizedBranches.length} authorized active branch${workspace.authorizedBranches.length === 1 ? "" : "es"}`,
          definition: "Active school branches accessible within the current branch scope.",
        };
      }

      case "school.academic_session_status": {
        const current = workspace.currentSession;
        if (!current) {
          return {
            status: "UNAVAILABLE",
            reason: "No academic session has been configured for this school.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        return {
          status: "AVAILABLE",
          value: workspace.availableSessions.length,
          displayValue: current.code,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: current.isLocked
            ? `${current.name} (Locked)`
            : current.isCurrent
              ? `${current.name} (Current)`
              : `${current.name} (Historical view)`,
          definition: "Selected academic session viewing context and lock state.",
          meta: {
            sessionName: current.name,
            sessionStatus: current.status,
            isCurrent: current.isCurrent,
            isLocked: current.isLocked,
          },
        };
      }

      case "school.user_memberships": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        let activeUsers = 0;
        let invitedUsers = 0;
        if (branchScope.mode === "ALL_SCHOOL") {
          const [active, invited] = await Promise.all([
            tx.schoolMembership.count({ where: { schoolId, status: "ACTIVE" } }),
            tx.schoolMembership.count({ where: { schoolId, status: "INVITED" } }),
          ]);
          activeUsers = active;
          invitedUsers = invited;
        } else if (branchScope.branchIds.length > 0) {
          const rows = await tx.branchMembership.findMany({
            where: {
              schoolId,
              branchId: { in: branchScope.branchIds },
              isActive: true,
              membership: { status: { in: ["ACTIVE", "INVITED"] } },
            },
            select: { membershipId: true, membership: { select: { status: true } } },
          });
          const seenActive = new Set<string>();
          const seenInvited = new Set<string>();
          for (const row of rows) {
            if (row.membership.status === "ACTIVE") seenActive.add(row.membershipId);
            if (row.membership.status === "INVITED") seenInvited.add(row.membershipId);
          }
          activeUsers = seenActive.size;
          invitedUsers = seenInvited.size;
        }
        return {
          status: "AVAILABLE",
          value: activeUsers,
          displayValue: String(activeUsers),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${invitedUsers} pending invitation${invitedUsers === 1 ? "" : "s"}`,
          definition: "Unique active school memberships within the authorized branch scope.",
        };
      }

      case "admissions.enquiry_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "preferred_branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized branches assigned.", calculatedAt: nowIso, definition: widget.description };
        }
        const rows =
          branchScope.mode === "ALL_SCHOOL"
            ? await tx.$queryRaw<Array<{ cnt: bigint }>>`
                SELECT COUNT(*)::bigint AS cnt FROM "admission_enquiries"
                WHERE "school_id" = ${schoolId}::uuid
                  AND "created_at" >= ${dateRange.startDate}::timestamptz
                  AND "created_at" <= ${dateRange.endDate}::timestamptz
              `.catch(() => [{ cnt: 0n }])
            : await tx.$queryRaw<Array<{ cnt: bigint }>>`
                SELECT COUNT(*)::bigint AS cnt FROM "admission_enquiries"
                WHERE "school_id" = ${schoolId}::uuid
                  AND "preferred_branch_id" = ANY(${branchScope.branchIds}::uuid[])
                  AND "created_at" >= ${dateRange.startDate}::timestamptz
                  AND "created_at" <= ${dateRange.endDate}::timestamptz
              `.catch(() => [{ cnt: 0n }]);
        const count = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: count,
          displayValue: String(count),
          calculatedAt: nowIso,
          dateFilterApplied: true,
          subtitle: `${dateRange.label}`,
          definition: "Count of prospective parent admission enquiries submitted within the selected date window.",
        };
      }

      case "admissions.application_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "preferred_branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized branches assigned.", calculatedAt: nowIso, definition: widget.description };
        }
        const rows =
          branchScope.mode === "ALL_SCHOOL"
            ? await tx.$queryRaw<Array<{ total: bigint; pending: bigint }>>`
                SELECT
                  COUNT(*)::bigint AS total,
                  COUNT(*) FILTER (WHERE "status" IN ('SUBMITTED', 'UNDER_REVIEW'))::bigint AS pending
                FROM "admission_applications"
                WHERE "school_id" = ${schoolId}::uuid
                  AND "submitted_at" >= ${dateRange.startDate}::timestamptz
                  AND "submitted_at" <= ${dateRange.endDate}::timestamptz
              `.catch(() => [{ total: 0n, pending: 0n }])
            : await tx.$queryRaw<Array<{ total: bigint; pending: bigint }>>`
                SELECT
                  COUNT(*)::bigint AS total,
                  COUNT(*) FILTER (WHERE "status" IN ('SUBMITTED', 'UNDER_REVIEW'))::bigint AS pending
                FROM "admission_applications"
                WHERE "school_id" = ${schoolId}::uuid
                  AND "preferred_branch_id" = ANY(${branchScope.branchIds}::uuid[])
                  AND "submitted_at" >= ${dateRange.startDate}::timestamptz
                  AND "submitted_at" <= ${dateRange.endDate}::timestamptz
              `.catch(() => [{ total: 0n, pending: 0n }]);
        const total = Number(rows[0]?.total ?? 0n);
        const pending = Number(rows[0]?.pending ?? 0n);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: true,
          subtitle: `${pending} awaiting or under review (${dateRange.label})`,
          definition: "Admission intake applications submitted within the selected date window.",
          meta: { pendingReviewCount: pending },
        };
      }

      case "admissions.application_status_breakdown": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "preferred_branch_id", false);
        const rows =
          branchScope.mode === "ALL_SCHOOL"
            ? await tx.$queryRaw<Array<{ status: string; cnt: bigint }>>`
                SELECT "status"::text AS status, COUNT(*)::bigint AS cnt
                FROM "admission_applications"
                WHERE "school_id" = ${schoolId}::uuid
                GROUP BY "status"
              `.catch(() => [])
            : branchScope.branchIds.length > 0
              ? await tx.$queryRaw<Array<{ status: string; cnt: bigint }>>`
                  SELECT "status"::text AS status, COUNT(*)::bigint AS cnt
                  FROM "admission_applications"
                  WHERE "school_id" = ${schoolId}::uuid
                    AND "preferred_branch_id" = ANY(${branchScope.branchIds}::uuid[])
                  GROUP BY "status"
                `.catch(() => [])
              : [];

        const chartData = rows.map((r) => ({
          name: r.status.replace(/_/g, " "),
          value: Number(r.cnt ?? 0n),
        }));
        const total = chartData.reduce((acc, row) => acc + row.value, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "All current applications grouped by review stage",
          definition: "Live pipeline distribution across SUBMITTED, UNDER_REVIEW, SHORTLISTED, ACCEPTED_FOR_NEXT_STEP, WAITLISTED, and REJECTED.",
          chartData,
        };
      }

      case "admissions.applications_over_time": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "preferred_branch_id", false);
        const rows =
          branchScope.mode === "ALL_SCHOOL"
            ? await tx.$queryRaw<Array<{ day: string; submitted: bigint; accepted: bigint }>>`
                SELECT
                  to_char(date_trunc('day', "submitted_at"), 'YYYY-MM-DD') AS day,
                  COUNT(*)::bigint AS submitted,
                  COUNT(*) FILTER (WHERE "status" = 'ACCEPTED_FOR_NEXT_STEP')::bigint AS accepted
                FROM "admission_applications"
                WHERE "school_id" = ${schoolId}::uuid
                  AND "submitted_at" >= ${dateRange.startDate}::timestamptz
                  AND "submitted_at" <= ${dateRange.endDate}::timestamptz
                GROUP BY date_trunc('day', "submitted_at")
                ORDER BY date_trunc('day', "submitted_at") ASC
                LIMIT 60
              `.catch(() => [])
            : branchScope.branchIds.length > 0
              ? await tx.$queryRaw<Array<{ day: string; submitted: bigint; accepted: bigint }>>`
                  SELECT
                    to_char(date_trunc('day', "submitted_at"), 'YYYY-MM-DD') AS day,
                    COUNT(*)::bigint AS submitted,
                    COUNT(*) FILTER (WHERE "status" = 'ACCEPTED_FOR_NEXT_STEP')::bigint AS accepted
                  FROM "admission_applications"
                  WHERE "school_id" = ${schoolId}::uuid
                    AND "preferred_branch_id" = ANY(${branchScope.branchIds}::uuid[])
                    AND "submitted_at" >= ${dateRange.startDate}::timestamptz
                    AND "submitted_at" <= ${dateRange.endDate}::timestamptz
                  GROUP BY date_trunc('day', "submitted_at")
                  ORDER BY date_trunc('day', "submitted_at") ASC
                  LIMIT 60
                `.catch(() => [])
              : [];

        const chartData = rows.map((r) => ({
          label: r.day,
          submitted: Number(r.submitted ?? 0n),
          accepted: Number(r.accepted ?? 0n),
        }));
        const total = chartData.reduce((acc, item) => acc + item.submitted, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: true,
          subtitle: `${dateRange.label} daily intake count`,
          definition: "Daily submission trend of online admission applications inside the chosen period.",
          chartData,
        };
      }

      case "admissions.enquiries_by_branch": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "preferred_branch_id", true);
        const rows =
          branchScope.mode === "ALL_SCHOOL"
            ? await tx.$queryRaw<Array<{ branch_name: string | null; cnt: bigint }>>`
                SELECT COALESCE(b."name", 'School-wide / Unassigned') AS branch_name, COUNT(*)::bigint AS cnt
                FROM "admission_enquiries" e
                LEFT JOIN "branches" b ON b."id" = e."preferred_branch_id" AND b."school_id" = e."school_id"
                WHERE e."school_id" = ${schoolId}::uuid
                  AND e."created_at" >= ${dateRange.startDate}::timestamptz
                  AND e."created_at" <= ${dateRange.endDate}::timestamptz
                GROUP BY COALESCE(b."name", 'School-wide / Unassigned')
                ORDER BY cnt DESC
                LIMIT 12
              `.catch(() => [])
            : branchScope.branchIds.length > 0
              ? await tx.$queryRaw<Array<{ branch_name: string | null; cnt: bigint }>>`
                  SELECT COALESCE(b."name", 'Assigned Branch') AS branch_name, COUNT(*)::bigint AS cnt
                  FROM "admission_enquiries" e
                  LEFT JOIN "branches" b ON b."id" = e."preferred_branch_id" AND b."school_id" = e."school_id"
                  WHERE e."school_id" = ${schoolId}::uuid
                    AND e."preferred_branch_id" = ANY(${branchScope.branchIds}::uuid[])
                    AND e."created_at" >= ${dateRange.startDate}::timestamptz
                    AND e."created_at" <= ${dateRange.endDate}::timestamptz
                  GROUP BY COALESCE(b."name", 'Assigned Branch')
                  ORDER BY cnt DESC
                  LIMIT 12
                `.catch(() => [])
              : [];

        const chartData = rows.map((r) => ({
          name: r.branch_name ?? "Unassigned",
          enquiries: Number(r.cnt ?? 0n),
        }));
        const total = chartData.reduce((acc, item) => acc + item.enquiries, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: true,
          subtitle: `${dateRange.label} enquiries by campus`,
          definition: "Prospective admission enquiries grouped by preferred branch.",
          chartData,
        };
      }

      case "website.status_overview": {
        const [website, domains, latestSeo] = await Promise.all([
          tx.website.findUnique({
            where: { schoolId },
            include: { _count: { select: { pages: true, releases: true } } },
          }),
          tx.domain.findMany({
            where: { schoolId },
            orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
            select: { hostname: true, verificationStatus: true, certificateStatus: true, isPrimary: true },
          }),
          tx.$queryRaw<Array<{ score: number | null; blocking_errors: number | null }>>`
            SELECT "score", "blocking_errors"
            FROM "website_seo_audits"
            WHERE "school_id" = ${schoolId}::uuid
            ORDER BY "created_at" DESC
            LIMIT 1
          `.catch(() => []),
        ]);

        if (!website) {
          return {
            status: "UNAVAILABLE",
            reason: "Website has not been initialized yet.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }

        const primaryDomain = domains.find((d) => d.isPrimary) ?? domains[0] ?? null;
        return {
          status: "AVAILABLE",
          value: website.publicationStatus === "PUBLISHED" ? 1 : 0,
          displayValue: website.publicationStatus,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: primaryDomain ? `${primaryDomain.hostname} (${primaryDomain.certificateStatus})` : "Subdomain routing active",
          definition: "Public website publication lifecycle, template, primary domain, and release count.",
          meta: {
            websiteId: website.id,
            templateKey: website.templateKey,
            publicationStatus: website.publicationStatus,
            publishedAt: website.publishedAt?.toISOString() ?? null,
            pagesCount: website._count.pages,
            releasesCount: website._count.releases,
            primaryDomain: primaryDomain?.hostname ?? null,
            seoScore: latestSeo[0]?.score ?? null,
          },
        };
      }

      case "website.page_count": {
        const [totalPages, publishedPages] = await Promise.all([
          tx.websitePage.count({ where: { schoolId, status: { not: "ARCHIVED" } } }),
          tx.websitePage.count({ where: { schoolId, status: "PUBLISHED" } }),
        ]);
        return {
          status: "AVAILABLE",
          value: totalPages,
          displayValue: String(totalPages),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${publishedPages} published page${publishedPages === 1 ? "" : "s"}`,
          definition: "Non-archived school website pages across published and draft states.",
        };
      }

      case "website.cms_content_status": {
        const rows = await tx.$queryRaw<Array<{ status: string; cnt: bigint }>>`
          SELECT "status"::text AS status, COUNT(*)::bigint AS cnt
          FROM "cms_content_entries"
          WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL
          GROUP BY "status"
        `.catch(() => []);
        const chartData = rows.map((r) => ({
          name: r.status.replace(/_/g, " "),
          count: Number(r.cnt ?? 0n),
        }));
        const total = chartData.reduce((acc, r) => acc + r.count, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Editorial items across Draft, In Review, Approved, and Rejected",
          definition: "Distribution of non-archived CMS entries by editorial workflow state.",
          chartData,
        };
      }

      case "website.recent_cms_activity": {
        const rows = await tx.$queryRaw<
          Array<{ id: string; module_key: string; title: string; status: string; updated_at: Date }>
        >`
          SELECT "id", "module_key", "title", "status"::text AS status, "updated_at"
          FROM "cms_content_entries"
          WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL
          ORDER BY "updated_at" DESC
          LIMIT 6
        `.catch(() => []);
        return {
          status: "AVAILABLE",
          value: rows.length,
          displayValue: String(rows.length),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Most recently modified CMS records",
          definition: "Latest CMS edits across notices, events, gallery, admissions, and disclosures.",
          items: rows.map((r) => ({
            id: r.id,
            title: r.title,
            moduleKey: r.module_key,
            status: r.status,
            updatedAt: new Date(r.updated_at).toISOString(),
          })),
        };
      }

      case "website.pending_content_approvals": {
        const [cmsRows, pubRows] = await Promise.all([
          tx.$queryRaw<Array<{ id: string; title: string; module_key: string; created_at: Date }>>`
            SELECT e."id", e."title", e."module_key", r."created_at"
            FROM "cms_approval_requests" r
            JOIN "cms_content_entries" e ON e."id" = r."entry_id" AND e."school_id" = r."school_id"
            WHERE r."school_id" = ${schoolId}::uuid AND r."status" = 'IN_REVIEW'
            ORDER BY r."created_at" DESC
            LIMIT 6
          `.catch(() => []),
          tx.$queryRaw<Array<{ id: string; release_version: number | null; created_at: Date }>>`
            SELECT a."id", w."release_number" AS release_version, a."created_at"
            FROM "website_publication_approvals" a
            LEFT JOIN "website_releases" w ON w."id" = a."release_id" AND w."school_id" = a."school_id"
            WHERE a."school_id" = ${schoolId}::uuid AND a."status" = 'PENDING'
            ORDER BY a."created_at" DESC
            LIMIT 4
          `.catch(() => []),
        ]);
        const items = [
          ...pubRows.map((p) => ({
            id: p.id,
            kind: "WEBSITE_RELEASE",
            title: `Website release v${p.release_version ?? "?"} pending approval`,
            href: "/portal/website/versions",
            createdAt: new Date(p.created_at).toISOString(),
          })),
          ...cmsRows.map((c) => ({
            id: c.id,
            kind: "CMS_CONTENT",
            title: `${c.title} (${c.module_key})`,
            href: "/portal/website/cms/approvals",
            createdAt: new Date(c.created_at).toISOString(),
          })),
        ];
        return {
          status: "AVAILABLE",
          value: items.length,
          displayValue: String(items.length),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${cmsRows.length} CMS + ${pubRows.length} release approval${pubRows.length === 1 ? "" : "s"}`,
          definition: "Pending CMS editorial reviews and website publication approvals awaiting sign-off.",
          items,
        };
      }

      case "website.traffic_summary": {
        const analyticsEnabled = process.env.WEBSITE_ANALYTICS_ENABLED === "true";
        const rows = await tx.$queryRaw<
          Array<{ metric_date: Date; views: bigint }>
        >`
          SELECT "metric_date", COALESCE(SUM("page_views"), 0)::bigint AS views
          FROM "website_analytics_daily"
          WHERE "school_id" = ${schoolId}::uuid
            AND "metric_date" >= ${dateRange.startDate.toISOString().slice(0, 10)}::date
            AND "metric_date" <= ${dateRange.endDate.toISOString().slice(0, 10)}::date
          GROUP BY "metric_date"
          ORDER BY "metric_date" ASC
          LIMIT 60
        `.catch(() => []);

        if (!analyticsEnabled && rows.length === 0) {
          return {
            status: "UNAVAILABLE",
            reason: "Website pageview collection is currently disabled (WEBSITE_ANALYTICS_ENABLED=false).",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }

        const chartData = rows.map((r) => ({
          label: new Date(r.metric_date).toISOString().slice(0, 10),
          views: Number(r.views ?? 0n),
        }));
        const total = chartData.reduce((acc, r) => acc + r.views, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: true,
          subtitle: `Page views across ${dateRange.label}`,
          definition: "Aggregate cookieless public website page views collected by Arclivo first-party analytics.",
          chartData,
        };
      }

      case "calendar.upcoming_events": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const nowTs = new Date();
        const horizonTs = new Date(nowTs.getTime() + 45 * 86_400_000);
        const rows =
          branchScope.mode === "ALL_SCHOOL"
            ? await tx.$queryRaw<
                Array<{ id: string; title: string; category: string; start_at: Date; venue: string | null }>
              >`
                SELECT "id", "title", "category", "start_at", "venue"
                FROM "school_events"
                WHERE "school_id" = ${schoolId}::uuid
                  AND "archived_at" IS NULL
                  AND "start_at" >= ${nowTs}::timestamptz
                  AND "start_at" <= ${horizonTs}::timestamptz
                ORDER BY "start_at" ASC
                LIMIT 6
              `.catch(() => [])
            : await tx.$queryRaw<
                Array<{ id: string; title: string; category: string; start_at: Date; venue: string | null }>
              >`
                SELECT "id", "title", "category", "start_at", "venue"
                FROM "school_events"
                WHERE "school_id" = ${schoolId}::uuid
                  AND "archived_at" IS NULL
                  AND ("branch_id" IS NULL OR "branch_id" = ANY(${branchScope.branchIds}::uuid[]))
                  AND "start_at" >= ${nowTs}::timestamptz
                  AND "start_at" <= ${horizonTs}::timestamptz
                ORDER BY "start_at" ASC
                LIMIT 6
              `.catch(() => []);
        return {
          status: "AVAILABLE",
          value: rows.length,
          displayValue: String(rows.length),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Upcoming public school events in the next 45 days",
          definition: "Authorized upcoming school events filtered by active branch scope.",
          items: rows.map((r) => ({
            id: r.id,
            title: r.title,
            category: r.category,
            startAt: new Date(r.start_at).toISOString(),
            venue: r.venue,
          })),
        };
      }

      case "subscription.plan_overview": {
        const sub = await tx.schoolSubscription.findFirst({
          where: { schoolId },
          orderBy: { createdAt: "desc" },
          include: {
            planVersion: {
              select: {
                configuration: true,
                plan: { select: { code: true } },
              },
            },
          },
        });
        if (!sub) {
          return {
            status: "UNAVAILABLE",
            reason: "No subscription plan is currently assigned to this school.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        const planConfigName = (sub.planVersion.configuration as { name?: string } | null)?.name;
        const planLabel = planConfigName ?? sub.planVersion.plan.code;
        const daysRemaining = sub.currentPeriodEnd
          ? Math.max(0, Math.ceil((sub.currentPeriodEnd.getTime() - Date.now()) / 86_400_000))
          : 0;
        return {
          status: "AVAILABLE",
          value: daysRemaining,
          displayValue: planLabel,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${sub.status} · ${sub.billingCycle} · ${daysRemaining}d remaining`,
          definition: "Current platform SaaS plan tier, billing status, and renewal window (separate from school student fees).",
          meta: {
            planKey: sub.planVersion.plan.code,
            status: sub.status,
            billingCycle: sub.billingCycle,
            renewsAt: sub.currentPeriodEnd?.toISOString() ?? null,
          },
        };
      }

      case "subscription.storage_usage": {
        const [assetsByCategory, storageCounter, subscription] = await Promise.all([
          tx.fileAsset.groupBy({
            by: ["category"],
            where: { schoolId, lifecycleStatus: { in: ["UPLOADING", "ACTIVE"] } },
            _sum: { sizeBytes: true },
          }),
          tx.usageCounter.findUnique({
            where: { schoolId_resourceKey: { schoolId, resourceKey: "storageBytes" } },
          }),
          tx.schoolSubscription.findFirst({
            where: { schoolId, status: { in: ["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] } },
            orderBy: { createdAt: "desc" },
            include: { planVersion: true },
          }),
        ]);
        const trackedBytes = assetsByCategory.reduce(
          (sum, row) => sum + (row._sum.sizeBytes ?? 0n),
          0n,
        );
        const effectiveBytes = storageCounter ? BigInt(storageCounter.usedValue) : trackedBytes;
        const limitRaw = subscription?.planVersion?.configuration
          ? (subscription.planVersion.configuration as { limits?: Record<string, string | null> }).limits?.storageBytes
          : null;
        const limitBytes = limitRaw ? BigInt(limitRaw) : null;
        const pct =
          limitBytes && limitBytes > 0n
            ? Math.min(100, Number((effectiveBytes * 100n) / limitBytes))
            : 0;

        return {
          status: "AVAILABLE",
          value: pct,
          displayValue: formatBytesHuman(effectiveBytes),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: limitBytes ? `Used of ${formatBytesHuman(limitBytes)} quota` : "VPS local object storage usage",
          definition: "Active file asset storage consumed on Arclivo VPS storage grouped by category.",
          chartData: assetsByCategory.map((row) => ({
            name: String(row.category),
            mb: Number(((Number(row._sum.sizeBytes ?? 0n)) / (1024 * 1024)).toFixed(2)),
          })),
          meta: {
            usedBytes: effectiveBytes.toString(),
            limitBytes: limitBytes ? limitBytes.toString() : null,
            percentUsed: pct,
          },
        };
      }

      case "support.open_tickets": {
        const canViewAllSchoolTickets = workspace.context.permissions.includes("school.support.view_school");
        const where: Prisma.SupportTicketWhereInput = {
          schoolId,
          status: { in: ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "ESCALATED"] },
          ...(canViewAllSchoolTickets ? {} : { createdByUserId: workspace.context.userId }),
        };
        if (workspace.context.branchScopeMode === "SINGLE_BRANCH" && workspace.context.branchId && canViewAllSchoolTickets) {
          where.OR = [{ branchId: workspace.context.branchId }, { branchId: null }];
        }
        const [grouped, recent] = await Promise.all([
          tx.supportTicket.groupBy({
            by: ["status"],
            where,
            _count: { _all: true },
          }),
          tx.supportTicket.findMany({
            where,
            orderBy: { lastActivityAt: "desc" },
            take: 5,
            select: { id: true, ticketNumber: true, subject: true, status: true, lastActivityAt: true },
          }),
        ]);
        const chartData = grouped.map((g) => ({
          name: g.status.replace(/_/g, " "),
          count: g._count._all,
        }));
        const total = chartData.reduce((acc, g) => acc + g.count, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: canViewAllSchoolTickets ? "Active school support requests" : "Your active support tickets",
          definition: "Open, in-progress, waiting-for-customer, and escalated support tickets.",
          chartData,
          items: recent.map((t) => ({
            id: t.id,
            ticketNumber: t.ticketNumber,
            subject: t.subject,
            status: t.status,
            lastActivityAt: t.lastActivityAt.toISOString(),
          })),
        };
      }

      case "activity.recent_school_activity": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const allowAdmissionEvents =
          workspace.context.permissions.includes("school.admission_applications.view") ||
          workspace.context.permissions.includes("school.admission_enquiries.view");
        const allowBillingEvents = workspace.context.permissions.includes("school.billing.view");

        const logs = await tx.auditLog.findMany({
          where: {
            schoolId,
            ...(branchScope.mode === "SINGLE" && branchScope.branchIds[0]
              ? { OR: [{ branchId: branchScope.branchIds[0] }, { branchId: null }] }
              : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 25,
          select: {
            id: true,
            action: true,
            entityType: true,
            branchId: true,
            actorId: true,
            createdAt: true,
          },
        });

        const filteredLogs = logs
          .filter((log) => {
            if (!allowAdmissionEvents && log.entityType.includes("admission")) return false;
            if (!allowBillingEvents && (log.entityType.includes("billing") || log.entityType.includes("subscription"))) {
              return false;
            }
            return true;
          })
          .slice(0, 8);

        const actorIds = [...new Set(filteredLogs.map((l) => l.actorId).filter((v): v is string => Boolean(v)))];
        const actors = actorIds.length > 0
          ? await tx.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, displayName: true } })
          : [];
        const actorNameMap = new Map(actors.map((a) => [a.id, a.displayName]));

        const safeItems = filteredLogs.map((log) => ({
          id: log.id,
          action: log.action,
          entityType: log.entityType,
          actorName: (log.actorId ? actorNameMap.get(log.actorId) : undefined) ?? "System",
          createdAt: log.createdAt.toISOString(),
        }));

        return {
          status: "AVAILABLE",
          value: safeItems.length,
          displayValue: String(safeItems.length),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Recent permission-filtered activity stream",
          definition: "Permission-filtered operational events without raw audit secrets or private documents.",
          items: safeItems,
        };
      }

      case "setup.school_checklist": {
        const [profile, website, subscription, verifiedDomains] = await Promise.all([
          tx.schoolProfile.findUnique({ where: { schoolId }, select: { logoAssetId: true, educationBoard: true } }),
          tx.website.findUnique({ where: { schoolId }, select: { publicationStatus: true } }),
          tx.schoolSubscription.findFirst({ where: { schoolId }, select: { status: true } }),
          tx.domain.count({ where: { schoolId, verificationStatus: "VERIFIED" } }),
        ]);

        const steps = [
          { key: "profile", label: "School profile", done: Boolean(workspace.branding.schoolName && profile?.educationBoard), href: "/portal/settings/school", phase: "CURRENT" },
          { key: "branding", label: "School branding logo", done: Boolean(profile?.logoAssetId), href: "/portal/settings/branding", phase: "CURRENT" },
          { key: "branch", label: "Primary branch", done: workspace.authorizedBranches.some((b) => b.isPrimary), href: "/portal/settings/branches", phase: "CURRENT" },
          { key: "session", label: "Current academic session", done: Boolean(workspace.currentSession), href: "/portal/settings/academic-sessions", phase: "CURRENT" },
          { key: "security", label: "Account 2FA security", done: workspace.user.twoFactorVerified || !workspace.user.requiresTwoFactor, href: "/portal/settings/security", phase: "CURRENT" },
          { key: "website", label: "School website setup", done: Boolean(website), href: "/portal/website", phase: "CURRENT" },
          { key: "subscription", label: "Subscription status", done: Boolean(subscription && subscription.status !== "SUSPENDED"), href: "/portal/billing", phase: "CURRENT" },
          { key: "domain", label: "Optional custom domain", done: verifiedDomains > 0, href: "/portal/settings/domains", phase: "CURRENT", optional: true },
        ];
        const requiredCurrent = steps.filter((s) => !s.optional);
        const completed = requiredCurrent.filter((s) => s.done).length;
        const pct = Math.round((completed / requiredCurrent.length) * 100);
        return {
          status: "AVAILABLE",
          value: pct,
          displayValue: `${completed}/${requiredCurrent.length}`,
          unit: "%",
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${pct}% of required school onboarding steps complete`,
          definition: "Checklist of verified school foundation milestones for onboarding readiness.",
          items: steps,
        };
      }

      case "students.active_total": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "current_branch_id", true);
        if (branchScope.mode === "EMPTY") {
          return {
            status: "UNAVAILABLE",
            reason: "No authorized school branch selected.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ active_cnt: bigint; total_hist: bigint }>>`
          SELECT
            COUNT(*) FILTER (WHERE "status"::text = 'ACTIVE')::bigint AS "active_cnt",
            COUNT(*)::bigint AS "total_hist"
          FROM "students"
          WHERE "school_id" = ${schoolId}::uuid
            AND (${branchIdsParam}::text[] IS NULL OR "current_branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ active_cnt: 0n, total_hist: 0n }]);
        const activeCount = Number(rows[0]?.active_cnt ?? 0n);
        const totalHistorical = Number(rows[0]?.total_hist ?? 0n);
        return {
          status: "AVAILABLE",
          value: activeCount,
          displayValue: String(activeCount),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${totalHistorical} total records including historical/withdrawn`,
          definition: "Active permanent students across authorized branches (distinct from historical records).",
        };
      }

      case "admissions.enrolled_new": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "student_admissions"
          WHERE "school_id" = ${schoolId}::uuid
            AND "admission_date" BETWEEN ${dateRange.startDate.toISOString().slice(0, 10)}::date AND ${dateRange.endDate.toISOString().slice(0, 10)}::date
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const count = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: count,
          displayValue: String(count),
          calculatedAt: nowIso,
          dateFilterApplied: true,
          subtitle: `${dateRange.label}`,
          definition: "Confirmed student admissions recorded inside the selected date window.",
        };
      }

      case "operations.library_circulation": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "lib.branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ active: bigint; overdue: bigint; copies: bigint }>>`
          SELECT COUNT(*) FILTER (WHERE l."status" = 'ACTIVE')::bigint AS "active",
                 COUNT(*) FILTER (WHERE l."status" = 'ACTIVE' AND l."due_at" < CURRENT_DATE)::bigint AS "overdue",
                 (SELECT COUNT(*)::bigint FROM "library_book_copies" c JOIN "libraries" lb ON lb."id" = c."library_id" AND lb."school_id" = c."school_id" WHERE c."school_id" = ${schoolId}::uuid AND (${branchIdsParam}::text[] IS NULL OR lb."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "copies"
          FROM "library_loans" l
          JOIN "libraries" lib ON lib."id" = l."library_id" AND lib."school_id" = l."school_id"
          WHERE l."school_id" = ${schoolId}::uuid
            AND (${branchIdsParam}::text[] IS NULL OR lib."branch_id"::text = ANY(${branchIdsParam}::text[]))
        `;
        const active = Number(rows[0]?.active ?? 0n);
        const overdue = Number(rows[0]?.overdue ?? 0n);
        const copies = Number(rows[0]?.copies ?? 0n);
        return { status: "AVAILABLE", value: active, displayValue: String(active), calculatedAt: nowIso, dateFilterApplied: false, subtitle: `${copies} copies catalogued · ${overdue} overdue return${overdue === 1 ? "" : "s"}`, definition: "Active library loans, catalogued copies, and overdue copies across the authorized branches.", meta: { overdue, copies } };
      }

      case "operations.transport_usage": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ routes: bigint; passengers: bigint; capacity: bigint; available_vehicles: bigint; expiring_documents: bigint }>>`
          SELECT
            (SELECT COUNT(*)::bigint FROM "transport_routes" r WHERE r."school_id" = ${schoolId}::uuid AND r."is_active" = true AND (${branchIdsParam}::text[] IS NULL OR r."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "routes",
            (SELECT COUNT(*)::bigint FROM "student_transport_allocations" a WHERE a."school_id" = ${schoolId}::uuid AND a."status" = 'ACTIVE' AND a."effective_from" <= CURRENT_DATE AND (a."effective_until" IS NULL OR a."effective_until" >= CURRENT_DATE) AND (${branchIdsParam}::text[] IS NULL OR a."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "passengers",
            (SELECT COALESCE(SUM(v."passenger_capacity"), 0)::bigint FROM "transport_vehicles" v WHERE v."school_id" = ${schoolId}::uuid AND v."status" NOT IN ('OUT_OF_SERVICE', 'RETIRED') AND (${branchIdsParam}::text[] IS NULL OR v."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "capacity",
            (SELECT COUNT(*)::bigint FROM "transport_vehicles" v WHERE v."school_id" = ${schoolId}::uuid AND v."status" = 'AVAILABLE' AND (${branchIdsParam}::text[] IS NULL OR v."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "available_vehicles",
            (SELECT COUNT(*)::bigint FROM "transport_vehicle_documents" d JOIN "transport_vehicles" v ON v."id" = d."vehicle_id" AND v."school_id" = d."school_id" WHERE d."school_id" = ${schoolId}::uuid AND d."expires_at" >= CURRENT_DATE AND d."expires_at" < CURRENT_DATE + INTERVAL '31 days' AND (${branchIdsParam}::text[] IS NULL OR v."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "expiring_documents"
        `;
        const routes = Number(rows[0]?.routes ?? 0n);
        const passengers = Number(rows[0]?.passengers ?? 0n);
        const capacity = Number(rows[0]?.capacity ?? 0n);
        const availableVehicles = Number(rows[0]?.available_vehicles ?? 0n);
        const expiringDocuments = Number(rows[0]?.expiring_documents ?? 0n);
        const percent = capacity > 0 ? Math.min(100, Math.round((passengers / capacity) * 100)) : 0;
        return { status: "AVAILABLE", value: passengers, displayValue: `${passengers}/${capacity}`, unit: "seats", calculatedAt: nowIso, dateFilterApplied: false, subtitle: `${routes} active routes · ${availableVehicles} vehicles available · ${percent}% capacity allocated · ${expiringDocuments} documents expiring within 30 days`, definition: "Current active student transport allocations compared with non-retired vehicle capacity; expiring documents are operational follow-up only, not a legal-compliance determination.", meta: { routes, passengers, capacity, availableVehicles, utilizationPercent: percent, expiringDocuments } };
      }

      case "operations.hostel_occupancy": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ beds: bigint; occupied: bigint; available: bigint }>>`
          SELECT
            (SELECT COUNT(*)::bigint FROM "hostel_beds" b WHERE b."school_id" = ${schoolId}::uuid AND b."status" NOT IN ('UNDER_MAINTENANCE', 'OUT_OF_SERVICE') AND (${branchIdsParam}::text[] IS NULL OR b."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "beds",
            (SELECT COUNT(DISTINCT a."bed_id")::bigint FROM "hostel_allocations" a WHERE a."school_id" = ${schoolId}::uuid AND a."status" = 'ACTIVE' AND a."effective_from" <= CURRENT_DATE AND (a."effective_until" IS NULL OR a."effective_until" >= CURRENT_DATE) AND (${branchIdsParam}::text[] IS NULL OR a."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "occupied",
            (SELECT COUNT(*)::bigint FROM "hostel_beds" b WHERE b."school_id" = ${schoolId}::uuid AND b."status" = 'AVAILABLE' AND (${branchIdsParam}::text[] IS NULL OR b."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "available"
        `;
        const beds = Number(rows[0]?.beds ?? 0n);
        const occupied = Number(rows[0]?.occupied ?? 0n);
        const available = Number(rows[0]?.available ?? 0n);
        const percent = beds > 0 ? Math.round((occupied / beds) * 100) : 0;
        return { status: "AVAILABLE", value: percent, displayValue: `${percent}%`, unit: "%", calculatedAt: nowIso, dateFilterApplied: false, subtitle: `${occupied} residents · ${available} available beds · ${beds} usable beds`, definition: "Active date-bounded student bed allocations divided by beds not under maintenance or out of service.", meta: { occupied, beds, available } };
      }

      case "operations.inventory_alerts": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "r.branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ item_id: string; name: string; warehouse_id: string; reorder_point: bigint; available: bigint }>>`
          WITH balances AS (
            SELECT b."school_id", b."item_id", b."warehouse_id", SUM(b."quantity_milli")::bigint AS "on_hand"
            FROM "inventory_balances" b WHERE b."school_id" = ${schoolId}::uuid GROUP BY b."school_id", b."item_id", b."warehouse_id"
          ), reservations AS (
            SELECT x."school_id", x."item_id", x."warehouse_id", SUM(x."quantity_milli")::bigint AS "reserved"
            FROM "inventory_reservations" x WHERE x."school_id" = ${schoolId}::uuid AND x."status" = 'ACTIVE' AND (x."expires_at" IS NULL OR x."expires_at" > CURRENT_TIMESTAMP) GROUP BY x."school_id", x."item_id", x."warehouse_id"
          )
          SELECT r."item_id", i."name", r."warehouse_id", r."reorder_point_milli" AS "reorder_point",
                 (COALESCE(b."on_hand", 0) - COALESCE(x."reserved", 0))::bigint AS "available"
          FROM "inventory_reorder_rules" r
          JOIN "inventory_items" i ON i."id" = r."item_id" AND i."school_id" = r."school_id"
          LEFT JOIN balances b ON b."school_id" = r."school_id" AND b."item_id" = r."item_id" AND b."warehouse_id" = r."warehouse_id"
          LEFT JOIN reservations x ON x."school_id" = r."school_id" AND x."item_id" = r."item_id" AND x."warehouse_id" = r."warehouse_id"
          WHERE r."school_id" = ${schoolId}::uuid AND r."is_active" = true
            AND (${branchIdsParam}::text[] IS NULL OR r."branch_id"::text = ANY(${branchIdsParam}::text[]))
            AND (COALESCE(b."on_hand", 0) - COALESCE(x."reserved", 0)) <= r."reorder_point_milli"
          ORDER BY "available" ASC, i."name" ASC LIMIT 10
        `;
        return { status: "AVAILABLE", value: rows.length, displayValue: String(rows.length), calculatedAt: nowIso, dateFilterApplied: false, subtitle: `${rows.length} low-stock item${rows.length === 1 ? "" : "s"} at or below configured reorder points`, definition: "Inventory items whose on-hand ledger quantity less active reservations meets or falls below an approved reorder rule. This alert does not place orders.", items: rows.map((row) => ({ name: row.name, warehouseId: row.warehouse_id, available: formatQuantityMilli(row.available), reorderPoint: formatQuantityMilli(row.reorder_point) })) };
      }

      case "admissions.converted_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "student_admissions"
          WHERE "school_id" = ${schoolId}::uuid
            AND "admission_type" = 'ONLINE_CONVERSION'
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const count = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: count,
          displayValue: String(count),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Online applications converted to permanent student records",
          definition: "Total website admission applications converted atomically into permanent students.",
        };
      }

      case "students.by_class": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const sessionId = workspace.context.academicSessionId;
        const rows = await tx.$queryRaw<Array<{ class_name: string; cnt: bigint }>>`
          SELECT e."class_name", COUNT(*)::bigint AS "cnt"
          FROM "student_enrollments" e
          WHERE e."school_id" = ${schoolId}::uuid
            AND e."status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
            AND (${sessionId}::uuid IS NULL OR e."academic_session_id" = ${sessionId}::uuid)
            AND (${branchIdsParam}::text[] IS NULL OR e."branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY e."class_name"
          ORDER BY e."class_name" ASC
          LIMIT 25
        `.catch(() => []);
        const chartData = rows.map((r) => ({ name: r.class_name, count: Number(r.cnt ?? 0n) }));
        const total = chartData.reduce((s, r) => s + r.count, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${chartData.length} class group(s) in current session`,
          definition: "Active student enrollments grouped by class/grade.",
          chartData,
        };
      }

      case "students.by_branch": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "current_branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ branch_name: string; cnt: bigint }>>`
          SELECT COALESCE(b."name", 'Unassigned') AS "branch_name", COUNT(*)::bigint AS "cnt"
          FROM "students" s
          LEFT JOIN "branches" b ON b."id" = s."current_branch_id" AND b."school_id" = s."school_id"
          WHERE s."school_id" = ${schoolId}::uuid
            AND s."status"::text = 'ACTIVE'
            AND (${branchIdsParam}::text[] IS NULL OR s."current_branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY b."name"
          ORDER BY "cnt" DESC
        `.catch(() => []);
        const chartData = rows.map((r) => ({ name: r.branch_name, count: Number(r.cnt ?? 0n) }));
        const total = chartData.reduce((s, r) => s + r.count, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${chartData.length} active branch group(s)`,
          definition: "Active student headcount grouped by authorized school branch.",
          chartData,
        };
      }

      case "students.lifecycle_breakdown": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "current_branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ status: string; cnt: bigint }>>`
          SELECT "status"::text, COUNT(*)::bigint AS "cnt"
          FROM "students"
          WHERE "school_id" = ${schoolId}::uuid
            AND (${branchIdsParam}::text[] IS NULL OR "current_branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY "status"
        `.catch(() => []);
        const chartData = rows.map((r) => ({ name: r.status.replace(/_/g, " "), count: Number(r.cnt ?? 0n) }));
        const total = chartData.reduce((s, r) => s + r.count, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Across Active, On Leave, Transferred, Withdrawn & Graduated",
          definition: "Permanent student master record lifecycle status distribution.",
          chartData,
        };
      }

      case "students.pending_placement": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "student_enrollments"
          WHERE "school_id" = ${schoolId}::uuid
            AND "status" = 'PENDING_PLACEMENT'::"StudentEnrollmentStatus"
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const count = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: count,
          displayValue: String(count),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: count === 0 ? "All admitted students are placed" : "Students awaiting class/section placement",
          definition: "Admitted students whose academic enrollment is in PENDING_PLACEMENT status.",
        };
      }

      case "students.missing_documents": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "current_branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "student_documents" sd
          INNER JOIN "students" s ON s."id" = sd."student_id" AND s."school_id" = sd."school_id"
          WHERE sd."school_id" = ${schoolId}::uuid
            AND sd."is_archived" = false
            AND sd."verification_status"::text IN ('PENDING', 'REJECTED', 'EXPIRED')
            AND (${branchIdsParam}::text[] IS NULL OR s."current_branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const count = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: count,
          displayValue: String(count),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: count === 0 ? "No pending student documents" : "Documents awaiting school verification",
          definition: "Student documents currently flagged PENDING, REJECTED, or EXPIRED.",
        };
      }

      case "guardians.verified_accounts": {
        const rows = await tx.$queryRaw<Array<{ active_cnt: bigint; invited_cnt: bigint }>>`
          SELECT
            COUNT(*) FILTER (WHERE "status" = 'ACTIVE')::bigint AS "active_cnt",
            COUNT(*) FILTER (WHERE "status" = 'INVITED')::bigint AS "invited_cnt"
          FROM "guardian_account_links"
          WHERE "school_id" = ${schoolId}::uuid
        `.catch(() => [{ active_cnt: 0n, invited_cnt: 0n }]);
        const activeCount = Number(rows[0]?.active_cnt ?? 0n);
        const invitedCount = Number(rows[0]?.invited_cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: activeCount,
          displayValue: String(activeCount),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${invitedCount} pending invitation(s)`,
          definition: "Verified parent and guardian accounts activated through expiring invitations.",
        };
      }

      case "students.capacity_usage": {
        const [activeRows, subRows, overrideRows] = await Promise.all([
          tx.$queryRaw<Array<{ cnt: bigint }>>`
            SELECT COUNT(*)::bigint AS "cnt"
            FROM "students"
            WHERE "school_id" = ${schoolId}::uuid
              AND "archived_at" IS NULL
              AND "status"::text IN ('ACTIVE', 'ON_LEAVE', 'PENDING_ADMISSION')
          `.catch(() => [{ cnt: 0n }]),
          tx.schoolSubscription.findFirst({
            where: { schoolId, status: { in: ["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] } },
            orderBy: { createdAt: "desc" },
            include: { planVersion: true },
          }),
          tx.$queryRaw<Array<{ limit_value: string | null }>>`
            SELECT "limit_value" FROM "school_entitlement_overrides"
            WHERE "school_id" = ${schoolId}::uuid AND "resource_key" = 'activeStudents'
              AND "is_active" = true AND ("expires_at" IS NULL OR "expires_at" > CURRENT_TIMESTAMP)
            LIMIT 1
          `.catch(() => []),
        ]);
        const used = Number(activeRows[0]?.cnt ?? 0n);
        const cfgLimits = (subRows?.planVersion?.configuration as { limits?: Record<string, string | number | null> } | undefined)?.limits;
        const overrideVal = overrideRows[0]?.limit_value;
        const rawLimit = overrideVal ?? cfgLimits?.activeStudents ?? null;
        const limit = typeof rawLimit === "number" ? rawLimit : typeof rawLimit === "string" && /^\d+$/.test(rawLimit) ? Number(rawLimit) : null;
        const pct = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
        return {
          status: "AVAILABLE",
          value: pct,
          displayValue: limit !== null ? `${used} / ${limit}` : String(used),
          unit: limit !== null ? "%" : undefined,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: limit !== null ? `${pct}% of billable student quota used` : "No active student cap configured on plan",
          definition: "Billable student seats (ACTIVE, ON_LEAVE, PENDING_ADMISSION) against subscription plan allowance.",
          meta: { used, limit, percentUsed: pct },
        };
      }

      case "hr.employee_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "current_branch_id", true);
        if (branchScope.mode === "EMPTY") {
          return {
            status: "UNAVAILABLE",
            reason: "No authorized school branch selected.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ active_cnt: bigint; total_cnt: bigint }>>`
          SELECT
            COUNT(*) FILTER (WHERE "status"::text IN ('ACTIVE', 'ON_LEAVE', 'ONBOARDING'))::bigint AS "active_cnt",
            COUNT(*)::bigint AS "total_cnt"
          FROM "employees"
          WHERE "school_id" = ${schoolId}::uuid
            AND "archived_at" IS NULL
            AND (${branchIdsParam}::text[] IS NULL OR "current_branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ active_cnt: 0n, total_cnt: 0n }]);
        const activeCount = Number(rows[0]?.active_cnt ?? 0n);
        const totalCount = Number(rows[0]?.total_cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: activeCount,
          displayValue: String(activeCount),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${totalCount} total non-archived employee profiles`,
          definition: "Permanent employees with ACTIVE, ON_LEAVE, or ONBOARDING status across authorized branches.",
        };
      }

      case "hr.teacher_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "current_branch_id", true);
        if (branchScope.mode === "EMPTY") {
          return {
            status: "UNAVAILABLE",
            reason: "No authorized school branch selected.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "employees"
          WHERE "school_id" = ${schoolId}::uuid
            AND "archived_at" IS NULL
            AND "is_teacher" = true
            AND "status"::text IN ('ACTIVE', 'ON_LEAVE', 'ONBOARDING')
            AND (${branchIdsParam}::text[] IS NULL OR "current_branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Active teaching faculty (same Employee master)",
          definition: "Employees flagged as active teachers in authorized branches.",
        };
      }

      case "hr.recruitment_open_positions": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", true);
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.mode === "EMPTY" ? [] : branchScope.branchIds;
        const [reqRows, candRows] = await Promise.all([
          tx.$queryRaw<Array<{ cnt: bigint }>>`
            SELECT COUNT(*)::bigint AS "cnt"
            FROM "recruitment_requisitions"
            WHERE "school_id" = ${schoolId}::uuid
              AND "approval_status" = 'APPROVED'
              AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
          `.catch(() => [{ cnt: 0n }]),
          tx.$queryRaw<Array<{ cnt: bigint }>>`
            SELECT COUNT(*)::bigint AS "cnt"
            FROM "recruitment_candidates"
            WHERE "school_id" = ${schoolId}::uuid
              AND "stage"::text NOT IN ('HIRED', 'REJECTED', 'WITHDRAWN')
          `.catch(() => [{ cnt: 0n }]),
        ]);
        const reqCnt = Number(reqRows[0]?.cnt ?? 0n);
        const candCnt = Number(candRows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: reqCnt,
          displayValue: String(reqCnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${candCnt} active candidate(s) in pipeline`,
          definition: "Approved recruitment requisitions with active hiring candidates.",
        };
      }

      case "hr.pending_onboardings": {
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "employee_onboardings"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'IN_PROGRESS'
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "New hires with open checklist items",
          definition: "Employees currently in IN_PROGRESS onboarding status.",
        };
      }

      case "hr.expiring_contracts": {
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "employment_contracts"
          WHERE "school_id" = ${schoolId}::uuid
            AND "status" = 'ACTIVE'
            AND "end_date" IS NOT NULL
            AND "end_date" <= (CURRENT_DATE + INTERVAL '60 days')
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Contracts ending within 60 days",
          definition: "Active employment contracts approaching end date.",
        };
      }

      case "hr.pending_document_verifications": {
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "employee_documents"
          WHERE "school_id" = ${schoolId}::uuid
            AND "verification_status"::text = 'PENDING'
            AND "is_archived" = false
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Files waiting HR verification",
          definition: "Non-archived employee documents with PENDING verification status.",
        };
      }

      case "hr.department_breakdown": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "current_branch_id", true);
        if (branchScope.mode === "EMPTY") {
          return {
            status: "UNAVAILABLE",
            reason: "No authorized school branch selected.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ label: string; cnt: bigint }>>`
          SELECT COALESCE(d."name", 'Unassigned') AS "label", COUNT(e."id")::bigint AS "cnt"
          FROM "employees" e
          LEFT JOIN "hr_departments" d ON d."id" = e."current_department_id" AND d."school_id" = e."school_id"
          WHERE e."school_id" = ${schoolId}::uuid
            AND e."archived_at" IS NULL
            AND e."status"::text IN ('ACTIVE', 'ON_LEAVE', 'ONBOARDING')
            AND (${branchIdsParam}::text[] IS NULL OR e."current_branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY d."name"
          ORDER BY "cnt" DESC
          LIMIT 8
        `.catch(() => []);
        const chartData = rows.map((r) => ({ name: r.label, count: Number(r.cnt) }));
        const total = chartData.reduce((s, r) => s + r.count, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `Distribution across ${chartData.length} department(s)`,
          definition: "Active employee count grouped by school department.",
          chartData,
        };
      }

      case "academics.class_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "academic_classes"
          WHERE "school_id" = ${schoolId}::uuid
            AND "archived_at" IS NULL
            AND "status" = 'ACTIVE'
            AND (${workspace.context.academicSessionId ?? null}::uuid IS NULL OR "academic_session_id" = ${workspace.context.academicSessionId ?? null}::uuid)
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const total = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Active session classes",
          definition: widget.description,
        };
      }

      case "academics.section_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "class_sections"
          WHERE "school_id" = ${schoolId}::uuid
            AND "archived_at" IS NULL
            AND "status" = 'ACTIVE'
            AND (${workspace.context.academicSessionId ?? null}::uuid IS NULL OR "academic_session_id" = ${workspace.context.academicSessionId ?? null}::uuid)
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const total = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Active sections with seats configured",
          definition: widget.description,
        };
      }

      case "academics.subject_count": {
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "subjects"
          WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL AND "is_active" = true
        `.catch(() => [{ cnt: 0n }]);
        const total = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Active school curriculum subjects",
          definition: widget.description,
        };
      }

      case "academics.room_count": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "classrooms"
          WHERE "school_id" = ${schoolId}::uuid
            AND "is_active" = true
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const total = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Standard rooms and specialized labs",
          definition: widget.description,
        };
      }

      case "academics.timetable_status": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ pub_cnt: bigint; draft_conflicts: bigint }>>`
          SELECT
            (SELECT COUNT(*)::bigint FROM "timetable_publications" tp
             WHERE tp."school_id" = ${schoolId}::uuid AND tp."is_active" = true
               AND (${workspace.context.academicSessionId ?? null}::uuid IS NULL OR tp."academic_session_id" = ${workspace.context.academicSessionId ?? null}::uuid)
               AND (${branchIdsParam}::text[] IS NULL OR tp."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "pub_cnt",
            (SELECT COALESCE(SUM(tv."hard_conflict_count"), 0)::bigint FROM "timetable_versions" tv
             JOIN "timetables" t ON t."id" = tv."timetable_id" AND t."school_id" = tv."school_id"
             WHERE tv."school_id" = ${schoolId}::uuid AND tv."id" = t."current_draft_version_id"
               AND (${branchIdsParam}::text[] IS NULL OR t."branch_id"::text = ANY(${branchIdsParam}::text[]))) AS "draft_conflicts"
        `.catch(() => [{ pub_cnt: 0n, draft_conflicts: 0n }]);
        const pubCount = Number(rows[0]?.pub_cnt ?? 0);
        const draftConflicts = Number(rows[0]?.draft_conflicts ?? 0);
        return {
          status: "AVAILABLE",
          value: pubCount,
          displayValue: `${pubCount} active`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${draftConflicts} draft hard conflict(s) pending`,
          definition: widget.description,
        };
      }

      case "academics.teacher_workload": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ label: string; cnt: bigint }>>`
          SELECT e."display_name" AS "label", COUNT(te."id")::bigint AS "cnt"
          FROM "timetable_entries" te
          JOIN "timetable_versions" tv ON tv."id" = te."version_id" AND tv."school_id" = te."school_id"
          JOIN "employees" e ON e."id" = te."primary_teacher_employee_id" AND e."school_id" = te."school_id"
          WHERE te."school_id" = ${schoolId}::uuid
            AND tv."status" = 'PUBLISHED'
            AND (${workspace.context.academicSessionId ?? null}::uuid IS NULL OR te."academic_session_id" = ${workspace.context.academicSessionId ?? null}::uuid)
            AND (${branchIdsParam}::text[] IS NULL OR te."branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY e."display_name"
          ORDER BY "cnt" DESC
          LIMIT 8
        `.catch(() => []);
        const chartData = rows.map((r) => ({ name: r.label, count: Number(r.cnt) }));
        const total = chartData.reduce((s, r) => s + r.count, 0);
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: String(total),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `Scheduled periods across ${chartData.length} teacher(s)`,
          definition: widget.description,
          chartData,
        };
      }

      case "attendance.student_today": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ status: StudentAttendanceStatus; cnt: bigint }>>`
          SELECT "status"::text, COUNT(*)::bigint AS "cnt"
          FROM "student_daily_attendances"
          WHERE "school_id" = ${schoolId}::uuid
            AND "attendance_date" = ${schoolToday}::date
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY "status"
        `.catch(() => []);
        const policy = await resolveEffectiveAttendancePolicyInTx(tx, schoolId, {
          audience: "STUDENT",
          branchId: workspace.context.branchId,
          academicSessionId: workspace.context.academicSessionId,
          onDate: schoolToday,
        });
        const result = calculateStudentAttendanceFromCounts(
          new Map(rows.map(({ status, cnt }) => [status, Number(cnt)] as const)),
          policy,
        );
        const unmarked = result.unmarkedDays;
        if (result.status === "UNAVAILABLE") {
          return {
            status: "UNAVAILABLE",
            reason: unmarked > 0 ? `${unmarked} record(s) still unmarked today.` : "No student attendance submitted yet today.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        const { percentage: rate, markedDays: marked } = result;
        return {
          status: "AVAILABLE",
          value: rate,
          displayValue: `${rate}%`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${marked} marked today${unmarked > 0 ? ` (${unmarked} unmarked provisional)` : ""}`,
          definition: widget.description,
        };
      }

      case "attendance.monthly_trend": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ dt: string; marked: bigint; present_eq: string }>>`
          SELECT
            to_char("attendance_date", 'YYYY-MM-DD') AS "dt",
            COUNT(*) FILTER (WHERE "status" NOT IN ('NOT_MARKED', 'NOT_REQUIRED'))::bigint AS "marked",
            COALESCE(SUM(
              CASE
                WHEN "status" IN ('PRESENT', 'LATE', 'EXCUSED_ABSENCE') THEN 1.0
                WHEN "status" = 'HALF_DAY' THEN 0.5
                ELSE 0.0
              END
            ), 0)::text AS "present_eq"
          FROM "student_daily_attendances"
          WHERE "school_id" = ${schoolId}::uuid
            AND "attendance_date" >= ${dateRange.startIso}::date
            AND "attendance_date" <= ${dateRange.endIso}::date
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY "attendance_date"
          ORDER BY "attendance_date" ASC
          LIMIT 31
        `.catch(() => []);
        if (rows.length === 0) {
          return {
            status: "UNAVAILABLE",
            reason: "No attendance history recorded in the selected window.",
            calculatedAt: nowIso,
            definition: widget.description,
          };
        }
        const chartData = rows
          .filter((r) => Number(r.marked) > 0)
          .map((r) => ({
            label: r.dt.slice(5),
            rate: Math.round((Number(r.present_eq) / Number(r.marked)) * 1000) / 10,
          }));
        const avg =
          chartData.length > 0
            ? Math.round((chartData.reduce((s, x) => s + x.rate, 0) / chartData.length) * 10) / 10
            : 0;
        return {
          status: "AVAILABLE",
          value: avg,
          displayValue: `${avg}%`,
          calculatedAt: nowIso,
          dateFilterApplied: true,
          subtitle: `Average attendance over ${chartData.length} day(s)`,
          definition: widget.description,
          chartData,
        };
      }

      case "hr.staff_attendance": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ status: string; cnt: bigint }>>`
          SELECT "status"::text, COUNT(*)::bigint AS "cnt"
          FROM "employee_daily_attendances"
          WHERE "school_id" = ${schoolId}::uuid
            AND "attendance_date" = CURRENT_DATE
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
          GROUP BY "status"
        `.catch(() => []);
        let present = 0;
        let onLeave = 0;
        let total = 0;
        for (const r of rows) {
          const n = Number(r.cnt);
          total += n;
          if (r.status === "PRESENT" || r.status === "LATE" || r.status === "ON_DUTY") present += n;
          else if (r.status === "PAID_LEAVE" || r.status === "UNPAID_LEAVE") onLeave += n;
        }
        return {
          status: "AVAILABLE",
          value: present,
          displayValue: total > 0 ? `${present}/${total}` : "0",
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${onLeave} on approved leave today`,
          definition: widget.description,
        };
      }

      case "attendance.pending_submissions": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "student_attendance_sessions"
          WHERE "school_id" = ${schoolId}::uuid
            AND "submission_state" = 'DRAFT'
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Draft registers waiting submission",
          definition: widget.description,
        };
      }

      case "attendance.pending_corrections": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "attendance_correction_requests"
          WHERE "school_id" = ${schoolId}::uuid
            AND "status" = 'PENDING'
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Attendance corrections awaiting approval",
          definition: widget.description,
        };
      }

      case "hr.incomplete_checkouts": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "employee_daily_attendances"
          WHERE "school_id" = ${schoolId}::uuid
            AND "is_incomplete_checkout" = TRUE
            AND "is_finalized" = FALSE
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Open shifts without recorded check-out",
          definition: widget.description,
        };
      }

      case "leave.pending_approvals": {
        const branchScope = resolveBranchScopeSqlCondition(workspace, "branch_id", false);
        if (branchScope.mode === "EMPTY") {
          return { status: "UNAVAILABLE", reason: "No authorized school branch selected.", calculatedAt: nowIso, definition: widget.description };
        }
        const branchIdsParam = branchScope.mode === "ALL_SCHOOL" ? null : branchScope.branchIds;
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "leave_applications"
          WHERE "school_id" = ${schoolId}::uuid
            AND "status" IN ('SUBMITTED', 'PENDING_APPROVAL')
            AND (${branchIdsParam}::text[] IS NULL OR "branch_id"::text = ANY(${branchIdsParam}::text[]))
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: String(cnt),
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Leave requests awaiting review",
          definition: widget.description,
        };
      }

      case "finance.feeCollectionToday":
      case "future.finance.feeCollectionToday": {
        const todayStart = new Date();
        todayStart.setUTCHours(0, 0, 0, 0);
        const rows = await tx.$queryRaw<Array<{ total_minor: bigint; cnt: bigint }>>`
          SELECT COALESCE(SUM("amount_minor"), 0)::bigint AS "total_minor", COUNT(*)::bigint AS "cnt"
          FROM "fee_payments"
          WHERE "school_id" = ${schoolId}::uuid
            AND "status"::text = 'VERIFIED'
            AND "verified_at" >= ${todayStart}
        `.catch(() => [{ total_minor: 0n, cnt: 0n }]);
        const total = rows[0]?.total_minor ?? 0n;
        const cnt = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: Number(total) / 100,
          displayValue: `₹${(Number(total) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${cnt} verified payment(s) today`,
          definition: "Sum of VERIFIED fee_payments verified today.",
        };
      }

      case "finance.monthlyCollection":
      case "future.finance.monthlyCollection": {
        const now = new Date();
        const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const rows = await tx.$queryRaw<Array<{ total_minor: bigint; cnt: bigint }>>`
          SELECT COALESCE(SUM("amount_minor"), 0)::bigint AS "total_minor", COUNT(*)::bigint AS "cnt"
          FROM "fee_payments"
          WHERE "school_id" = ${schoolId}::uuid
            AND "status"::text = 'VERIFIED'
            AND "verified_at" >= ${monthStart}
        `.catch(() => [{ total_minor: 0n, cnt: 0n }]);
        const total = rows[0]?.total_minor ?? 0n;
        return {
          status: "AVAILABLE",
          value: Number(total) / 100,
          displayValue: `₹${(Number(total) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${Number(rows[0]?.cnt ?? 0n)} verified receipt(s) this month`,
          definition: "Cumulative verified fee collections in current calendar month.",
        };
      }

      case "finance.outstandingDues":
      case "future.finance.outstandingDues": {
        const rows = await tx.$queryRaw<Array<{ outstanding_minor: bigint; overdue_count: bigint }>>`
          SELECT
            COALESCE(SUM(GREATEST(0, inv."total_minor" - COALESCE(alloc."paid_minor", 0))), 0)::bigint AS "outstanding_minor",
            COUNT(*) FILTER (WHERE inv."due_date" < CURRENT_DATE AND inv."total_minor" > COALESCE(alloc."paid_minor", 0))::bigint AS "overdue_count"
          FROM "student_fee_invoices" inv
          LEFT JOIN (
            SELECT a."invoice_id", SUM(a."amount_minor") AS "paid_minor"
            FROM "fee_payment_allocations" a
            JOIN "fee_payments" p ON p."id" = a."payment_id" AND p."school_id" = a."school_id"
            WHERE p."status"::text = 'VERIFIED'
            GROUP BY a."invoice_id"
          ) alloc ON alloc."invoice_id" = inv."id"
          WHERE inv."school_id" = ${schoolId}::uuid
            AND inv."status"::text IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE')
        `.catch(() => [{ outstanding_minor: 0n, overdue_count: 0n }]);
        const out = rows[0]?.outstanding_minor ?? 0n;
        return {
          status: "AVAILABLE",
          value: Number(out) / 100,
          displayValue: `₹${(Number(out) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${Number(rows[0]?.overdue_count ?? 0n)} overdue invoice(s)`,
          definition: "Authoritative invoice totals minus verified allocations and applied credits.",
        };
      }

      case "finance.expensesSummary":
      case "future.finance.expensesSummary": {
        const rows = await tx.$queryRaw<Array<{ paid_minor: bigint; awaiting_cnt: bigint }>>`
          SELECT
            COALESCE(SUM("amount_minor") FILTER (WHERE "status" = 'PAID'), 0)::bigint AS "paid_minor",
            COUNT(*) FILTER (WHERE "status" IN ('SUBMITTED', 'PENDING_ACCOUNTS_APPROVAL'))::bigint AS "awaiting_cnt"
          FROM "expense_records"
          WHERE "school_id" = ${schoolId}::uuid
        `.catch(() => [{ paid_minor: 0n, awaiting_cnt: 0n }]);
        const paid = rows[0]?.paid_minor ?? 0n;
        return {
          status: "AVAILABLE",
          value: Number(paid) / 100,
          displayValue: `₹${(Number(paid) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${Number(rows[0]?.awaiting_cnt ?? 0n)} awaiting approval`,
          definition: "Settled school operational expenses and pending approval queue count.",
        };
      }

      case "hr.payrollStatus":
      case "future.hr.payrollStatus": {
        const rows = await tx.$queryRaw<Array<{ net_minor: bigint; status: string }>>`
          SELECT COALESCE("total_net_minor", 0)::bigint AS "net_minor", "status"::text AS "status"
          FROM "payroll_runs"
          WHERE "school_id" = ${schoolId}::uuid
          ORDER BY "created_at" DESC
          LIMIT 1
        `.catch(() => []);
        const latest = rows[0];
        return {
          status: "AVAILABLE",
          value: latest ? Number(latest.net_minor) / 100 : 0,
          displayValue: latest
            ? `₹${(Number(latest.net_minor) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
            : "No run yet",
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: latest ? `Latest run: ${latest.status}` : "Configure payroll period to start",
          definition: "Latest monthly payroll run net salary total and approval/disbursement status.",
        };
      }

      case "finance.cashAndBankBalance": {
        const rows = await tx.$queryRaw<Array<{ balance_minor: bigint }>>`
          SELECT COALESCE(SUM(coa."opening_debit_minor" - coa."opening_credit_minor" + COALESCE(l."net_dr", 0)), 0)::bigint AS "balance_minor"
          FROM "chart_of_accounts" coa
          LEFT JOIN (
            SELECT jl."account_id", SUM(jl."debit_minor" - jl."credit_minor") AS "net_dr"
            FROM "accounting_journal_lines" jl
            JOIN "accounting_journals" j ON j."id" = jl."journal_id"
            WHERE j."school_id" = ${schoolId}::uuid AND j."status"::text IN ('POSTED', 'REVERSED')
            GROUP BY jl."account_id"
          ) l ON l."account_id" = coa."id"
          WHERE coa."school_id" = ${schoolId}::uuid AND coa."code" LIKE '10%'
        `.catch(() => [{ balance_minor: 0n }]);
        const bal = rows[0]?.balance_minor ?? 0n;
        return {
          status: "AVAILABLE",
          value: Number(bal) / 100,
          displayValue: `₹${(Number(bal) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "General ledger Cash (1010) + Bank (1020)",
          definition: "Sum of posted Cash & Bank ledger account balances.",
        };
      }

      case "finance.pendingVerifications": {
        const [payRows, refRows] = await Promise.all([
          tx.$queryRaw<Array<{ cnt: bigint }>>`
            SELECT COUNT(*)::bigint AS "cnt" FROM "fee_payments"
            WHERE "school_id" = ${schoolId}::uuid AND "status"::text = 'PENDING_VERIFICATION'
          `.catch(() => [{ cnt: 0n }]),
          tx.$queryRaw<Array<{ cnt: bigint }>>`
            SELECT COUNT(*)::bigint AS "cnt" FROM "fee_refunds"
            WHERE "school_id" = ${schoolId}::uuid AND "status"::text IN ('REQUESTED', 'APPROVED')
          `.catch(() => [{ cnt: 0n }]),
        ]);
        const pCnt = Number(payRows[0]?.cnt ?? 0n);
        const rCnt = Number(refRows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: pCnt + rCnt,
          displayValue: `${pCnt} payments / ${rCnt} refunds`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: "Payments awaiting bank/cheque clearing & refunds",
          definition: "Pending payment verifications and uncompleted refund requests.",
        };
      }

      case "exams.upcomingSchedules":
      case "future.exams.upcomingSchedules": {
        const rows = await tx.$queryRaw<Array<{ id: string; code: string; name: string; status: string; start_date: Date }>>`
          SELECT "id"::text, "code", "name", "status"::text, "start_date"
          FROM "examinations"
          WHERE "school_id" = ${schoolId}::uuid
            AND "archived_at" IS NULL
            AND "status"::text IN ('CONFIGURED', 'SCHEDULED', 'SCHEDULE_PUBLISHED', 'IN_PROGRESS', 'MARKS_ENTRY')
          ORDER BY "start_date" ASC
          LIMIT 5
        `.catch(() => []);
        return {
          status: "AVAILABLE",
          value: rows.length,
          displayValue: `${rows.length} active`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: rows[0] ? `Next: ${rows[0].name}` : "No active exam windows",
          definition: "Upcoming and in-progress school examinations.",
          items: rows.map((r) => ({
            id: r.id,
            label: `${r.code} — ${r.name}`,
            secondary: r.start_date instanceof Date ? r.start_date.toISOString().slice(0, 10) : String(r.start_date),
            badge: r.status,
            href: `/portal/examinations/${r.id}`,
          })),
        };
      }

      case "exams.performanceOverview":
      case "future.exams.performanceOverview": {
        const rows = await tx.$queryRaw<Array<{ total_cnt: bigint; pass_cnt: bigint; avg_pct: number }>>`
          SELECT
            COUNT(*)::bigint AS "total_cnt",
            COUNT(*) FILTER (WHERE "status"::text = 'PASS')::bigint AS "pass_cnt",
            COALESCE(AVG("percentage"::float8), 0)::float8 AS "avg_pct"
          FROM "student_examination_results"
          WHERE "school_id" = ${schoolId}::uuid AND "is_published" = true
        `.catch(() => [{ total_cnt: 0n, pass_cnt: 0n, avg_pct: 0 }]);
        const total = Number(rows[0]?.total_cnt ?? 0n);
        const passed = Number(rows[0]?.pass_cnt ?? 0n);
        const passPct = total > 0 ? Math.round((passed / total) * 1000) / 10 : 0;
        return {
          status: "AVAILABLE",
          value: passPct,
          displayValue: `${passPct}% pass rate`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${passed} passed of ${total} published results`,
          definition: "Published examination result pass ratio across active school records.",
        };
      }

      case "exams.marksCompletion": {
        const rows = await tx.$queryRaw<Array<{ total_cnt: bigint; done_cnt: bigint }>>`
          SELECT
            COUNT(*)::bigint AS "total_cnt",
            COUNT(*) FILTER (WHERE "status"::text IN ('SUBMITTED', 'APPROVED', 'LOCKED'))::bigint AS "done_cnt"
          FROM "marks_submissions"
          WHERE "school_id" = ${schoolId}::uuid
        `.catch(() => [{ total_cnt: 0n, done_cnt: 0n }]);
        const total = Number(rows[0]?.total_cnt ?? 0n);
        const done = Number(rows[0]?.done_cnt ?? 0n);
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        return {
          status: "AVAILABLE",
          value: pct,
          displayValue: `${pct}% (${done}/${total})`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${Math.max(total - done, 0)} submissions pending`,
          definition: "Ratio of submitted, approved, or locked marks batches.",
        };
      }

      case "exams.resultsAwaitingApproval": {
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "result_versions"
          WHERE "school_id" = ${schoolId}::uuid AND "status" = 'CALCULATED' AND "is_published" = false
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: `${cnt} pending`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: cnt > 0 ? "Review and authorize in Results Approval" : "All computed results reviewed",
          definition: "Calculated immutable result versions awaiting approval.",
        };
      }

      case "lms.homeworkStatus":
      case "future.academics.homeworkStatus": {
        const [hwRows, subRows] = await Promise.all([
          tx.$queryRaw<Array<{ cnt: bigint }>>`
            SELECT COUNT(*)::bigint AS "cnt" FROM "lms_assignments"
            WHERE "school_id" = ${schoolId}::uuid AND "status"::text = 'PUBLISHED'
          `.catch(() => [{ cnt: 0n }]),
          tx.$queryRaw<Array<{ submitted_cnt: bigint; graded_cnt: bigint }>>`
            SELECT
              COUNT(*) FILTER (WHERE "status"::text IN ('SUBMITTED','SUBMITTED_LATE','RESUBMITTED','UNDER_REVIEW','GRADED'))::bigint AS "submitted_cnt",
              COUNT(*) FILTER (WHERE "status"::text = 'GRADED')::bigint AS "graded_cnt"
            FROM "lms_assignment_submissions"
            WHERE "school_id" = ${schoolId}::uuid
          `.catch(() => [{ submitted_cnt: 0n, graded_cnt: 0n }]),
        ]);
        const hwCnt = Number(hwRows[0]?.cnt ?? 0n);
        const subCnt = Number(subRows[0]?.submitted_cnt ?? 0n);
        const grdCnt = Number(subRows[0]?.graded_cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: hwCnt,
          displayValue: `${hwCnt} active assignments`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${subCnt} submissions (${grdCnt} graded)`,
          definition: "Published homework/assignments and submitted student responses.",
        };
      }

      case "lms.activeCourses": {
        const rows = await tx.$queryRaw<Array<{ course_cnt: bigint; lesson_cnt: bigint }>>`
          SELECT
            (SELECT COUNT(*) FROM "lms_learning_courses" WHERE "school_id" = ${schoolId}::uuid AND "status"::text = 'PUBLISHED')::bigint AS "course_cnt",
            (SELECT COUNT(*) FROM "lms_digital_lessons" WHERE "school_id" = ${schoolId}::uuid AND "status"::text = 'PUBLISHED')::bigint AS "lesson_cnt"
        `.catch(() => [{ course_cnt: 0n, lesson_cnt: 0n }]);
        const courses = Number(rows[0]?.course_cnt ?? 0n);
        const lessons = Number(rows[0]?.lesson_cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: courses,
          displayValue: `${courses} courses`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${lessons} published digital lessons`,
          definition: "Published LMS courses and approved lesson revisions.",
        };
      }

      case "lms.pendingGrading": {
        const rows = await tx.$queryRaw<Array<{ sub_cnt: bigint; quiz_cnt: bigint }>>`
          SELECT
            (SELECT COUNT(*) FROM "lms_assignment_submissions" WHERE "school_id" = ${schoolId}::uuid AND "status"::text IN ('SUBMITTED','SUBMITTED_LATE','RESUBMITTED','UNDER_REVIEW'))::bigint AS "sub_cnt",
            (SELECT COUNT(*) FROM "lms_quiz_results" WHERE "school_id" = ${schoolId}::uuid AND "pending_manual_review" = true)::bigint AS "quiz_cnt"
        `.catch(() => [{ sub_cnt: 0n, quiz_cnt: 0n }]);
        const subCnt = Number(rows[0]?.sub_cnt ?? 0n);
        const qzCnt = Number(rows[0]?.quiz_cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: subCnt + qzCnt,
          displayValue: `${subCnt + qzCnt} pending review`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${subCnt} assignments / ${qzCnt} subjective quizzes`,
          definition: "Submissions awaiting teacher grading or manual subjective quiz review.",
        };
      }

      case "communication.deliveryOverview": {
        const rows = await tx.$queryRaw<Array<{ total: bigint; delivered: bigint }>>`
          SELECT
            COUNT(*)::bigint AS "total",
            COUNT(*) FILTER (WHERE "status"::text IN ('DELIVERED','READ'))::bigint AS "delivered"
          FROM "comm_outbound_messages"
          WHERE "school_id" = ${schoolId}::uuid
        `.catch(() => [{ total: 0n, delivered: 0n }]);
        const total = Number(rows[0]?.total ?? 0n);
        const delivered = Number(rows[0]?.delivered ?? 0n);
        const rate = total > 0 ? Math.round((delivered / total) * 100) : 0;
        return {
          status: "AVAILABLE",
          value: total,
          displayValue: `${total} sent`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: total > 0 ? `${delivered} delivered (${rate}%)` : "Configure channels to dispatch",
          definition: "Outbound communication messages recorded across school channels.",
        };
      }

      case "communication.unreadInbox": {
        const rows = await tx.$queryRaw<Array<{ open_cnt: bigint; unread_sum: bigint }>>`
          SELECT
            COUNT(*)::bigint AS "open_cnt",
            COALESCE(SUM("unread_count"), 0)::bigint AS "unread_sum"
          FROM "comm_conversations"
          WHERE "school_id" = ${schoolId}::uuid AND "status"::text IN ('OPEN','AWAITING_REPLY','PENDING')
        `.catch(() => [{ open_cnt: 0n, unread_sum: 0n }]);
        const openCnt = Number(rows[0]?.open_cnt ?? 0n);
        const unread = Number(rows[0]?.unread_sum ?? 0n);
        return {
          status: "AVAILABLE",
          value: unread,
          displayValue: `${unread} unread`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${openCnt} open inbox conversations`,
          definition: "Active unified inbox conversations awaiting school response.",
        };
      }

      case "communication.budgetUtilization": {
        const period = `${new Date().getUTCFullYear()}-${String(new Date().getUTCMonth() + 1).padStart(2, "0")}`;
        const rows = await tx.$queryRaw<Array<{ cap: bigint; spent: bigint }>>`
          SELECT
            COALESCE((SELECT SUM("monthly_limit_minor") FROM "comm_budgets" WHERE "school_id" = ${schoolId}::uuid AND "billing_period" = ${period}), 0)::bigint AS "cap",
            COALESCE((SELECT SUM("actual_cost_minor" + "reserved_cost_minor") FROM "comm_usage_counters" WHERE "school_id" = ${schoolId}::uuid AND "billing_period" = ${period}), 0)::bigint AS "spent"
        `.catch(() => [{ cap: 0n, spent: 0n }]);
        const cap = Number(rows[0]?.cap ?? 0n);
        const spent = Number(rows[0]?.spent ?? 0n);
        return {
          status: "AVAILABLE",
          value: spent,
          displayValue: `₹${(spent / 100).toFixed(2)}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: cap > 0 ? `of ₹${(cap / 100).toFixed(2)} monthly cap (${period})` : `Period ${period} active`,
          definition: "Monthly minor-unit communication spend and reservation balance.",
        };
      }

      case "automation.activeWorkflows": {
        const rows = await tx.$queryRaw<Array<{ active: bigint; total: bigint }>>`
          SELECT
            COUNT(*) FILTER (WHERE "status"::text = 'ACTIVE' AND "archived_at" IS NULL)::bigint AS "active",
            COUNT(*) FILTER (WHERE "archived_at" IS NULL)::bigint AS "total"
          FROM "auto_workflows"
          WHERE "school_id" = ${schoolId}::uuid
        `.catch(() => [{ active: 0n, total: 0n }]);
        const active = Number(rows[0]?.active ?? 0n);
        const total = Number(rows[0]?.total ?? 0n);
        return {
          status: "AVAILABLE",
          value: active,
          displayValue: `${active}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${total} total configured workflow(s)`,
          definition: "Count of active no-code school automation workflows.",
        };
      }

      case "automation.executionHealth": {
        const rows = await tx.$queryRaw<Array<{ total: bigint; ok: bigint; dlq: bigint }>>`
          SELECT
            COUNT(*)::bigint AS "total",
            COUNT(*) FILTER (WHERE "status"::text = 'COMPLETED')::bigint AS "ok",
            (SELECT COUNT(*)::bigint FROM "auto_dead_letters" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'OPEN') AS "dlq"
          FROM "auto_executions"
          WHERE "school_id" = ${schoolId}::uuid
        `.catch(() => [{ total: 0n, ok: 0n, dlq: 0n }]);
        const total = Number(rows[0]?.total ?? 0n);
        const ok = Number(rows[0]?.ok ?? 0n);
        const dlq = Number(rows[0]?.dlq ?? 0n);
        const pct = total > 0 ? Math.round((ok / total) * 100) : 100;
        return {
          status: "AVAILABLE",
          value: pct,
          displayValue: `${pct}%`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: `${total} run(s) • ${dlq} open dead-letter(s)`,
          definition: "Execution completion percentage and dead-letter health.",
        };
      }

      case "automation.pendingApprovals": {
        const rows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "auto_approval_requests"
          WHERE "school_id" = ${schoolId}::uuid AND "status"::text = 'PENDING'
        `.catch(() => [{ cnt: 0n }]);
        const cnt = Number(rows[0]?.cnt ?? 0n);
        return {
          status: "AVAILABLE",
          value: cnt,
          displayValue: `${cnt}`,
          calculatedAt: nowIso,
          dateFilterApplied: false,
          subtitle: cnt > 0 ? "Awaiting human sign-off" : "All automation gates clear",
          definition: "Human-in-the-loop workflow approval gates awaiting action.",
        };
      }

      default:
        return {
          status: "UNAVAILABLE",
          reason: "Metric provider is not implemented for this widget yet.",
          calculatedAt: nowIso,
          definition: widget.description,
        };
    }
  } catch {
    return {
      status: "ERROR",
      reason: widget.errorLabel,
      calculatedAt: nowIso,
      definition: widget.description,
    };
  }
}

export async function getAuthorizedDashboardPayload(options?: {
  workspace?: ResolvedSchoolWorkspaceReady;
  actor?: VerifiedSchoolActor;
  dateRangePreset?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  presetOverride?: string | null;
}): Promise<DashboardPayload> {
  const resolved =
    options?.workspace ??
    (await resolveSchoolWorkspaceContext({ actor: options?.actor }));

  if (resolved.status !== "READY") {
    throw new DashboardServiceError(
      resolved.message,
      resolved.status === "UNAUTHENTICATED" ? 401 : 403,
      resolved.status,
    );
  }

  const permissionsSet = new Set(resolved.context.permissions);
  const featuresSet = new Set(resolved.context.enabledFeatures);

  if (
    !permissionsSet.has("school.dashboard.view") &&
    !permissionsSet.has("school.view") &&
    resolved.context.roleKeys.length === 0
  ) {
    throw new DashboardServiceError("You do not have permission to view this dashboard.", 403, "FORBIDDEN");
  }

  const prisma = getPrismaClient();
  const savedPrefRows = await withTenantTransaction(
    prisma,
    {
      schoolId: resolved.context.schoolId,
      actorId: resolved.context.userId,
      actorMembershipId: resolved.context.membershipId,
    },
    async (tx) =>
      tx.$queryRaw<
        Array<{
          preset_key: string;
          layout_config: unknown;
          default_date_range: string;
        }>
      >`
        SELECT "preset_key", "layout_config", "default_date_range"
        FROM "dashboard_preferences"
        WHERE "school_id" = ${resolved.context.schoolId}::uuid
          AND "membership_id" = ${resolved.context.membershipId}::uuid
        LIMIT 1
      `.catch(() => []),
  );

  const savedPref = savedPrefRows[0];
  const savedWidgetsParsed = (() => {
    const raw = savedPref?.layout_config;
    if (!raw || typeof raw !== "object") return undefined;
    const widgets = (raw as { widgets?: unknown }).widgets;
    if (!Array.isArray(widgets)) return undefined;
    return widgets
      .filter((w): w is DashboardPresetWidgetItem => Boolean(w && typeof w === "object" && "widgetKey" in w))
      .map((w, idx) => ({
        widgetKey: String(w.widgetKey),
        size: (["sm", "md", "lg", "full"].includes(String(w.size)) ? w.size : "md") as WidgetSize,
        order: typeof w.order === "number" ? w.order : idx + 1,
        visible: typeof w.visible === "boolean" ? w.visible : true,
      }));
  })();

  const defaultPresetKey = resolveDefaultPresetKey(resolved.context.roleKeys);
  const requestedPreset = options?.presetOverride;
  const chosenPresetKey =
    requestedPreset && dashboardPresetRegistry.some((p) => p.key === requestedPreset)
      ? requestedPreset
      : savedPref?.preset_key && savedPref.preset_key !== "AUTO"
        ? savedPref.preset_key
        : defaultPresetKey;

  const { preset, widgets: layoutWidgets } = resolvePermittedDashboardLayout({
    presetKey: chosenPresetKey,
    savedWidgets: requestedPreset ? undefined : savedWidgetsParsed,
    permissions: permissionsSet,
    enabledFeatures: featuresSet,
    branchScopeMode: resolved.context.branchScopeMode,
    hasSchoolWideAccess: resolved.context.hasSchoolWideAccess,
  });

  const dateRange = resolveDashboardDateRange({
    preset: options?.dateRangePreset ?? savedPref?.default_date_range ?? "this_month",
    startDate: options?.startDate,
    endDate: options?.endDate,
    timezone: resolved.context.timezone,
    currentSessionStart: resolved.currentSession?.startDate,
    currentSessionEnd: resolved.currentSession?.endDate,
  });

  const redis = await getOptionalRedisClient();
  const scopeHash = buildPermissionScopeHash(resolved);
  const branchScopeKey = resolved.context.branchId ?? "all";
  const sessionKey = resolved.context.academicSessionId ?? "none";
  const schoolToday = getLocalClockInTimezone(resolved.context.timezone ?? "Asia/Kolkata").dateIso;
  const metricDateKey = (def: DashboardWidgetDefinition) =>
    def.key === "attendance.student_today" ? schoolToday : def.supportsDateFilter ? dateRange.cacheKey : "current";

  // Check per-widget cache before hitting DB
  const metricsMap = new Map<string, MetricResult>();
  const uncachedWidgets: DashboardWidgetDefinition[] = [];

  for (const item of layoutWidgets) {
    if (!item.visible) continue;
    const def = getDashboardWidgetDefinition(item.widgetKey);
    if (!def) continue;
    if (def.implementationStatus === "PLANNED") {
      metricsMap.set(def.key, {
        status: "UNAVAILABLE",
        reason: def.emptyLabel,
        calculatedAt: new Date().toISOString(),
        definition: def.description,
      });
      continue;
    }
    if (redis) {
      const key = dashboardCacheKey({
        environment: getCacheEnvironment(),
        schoolId: resolved.context.schoolId,
        branchScope: branchScopeKey,
        academicSessionId: sessionKey,
        dateRangeKey: metricDateKey(def),
        metricKey: def.key,
        permissionScopeHash: scopeHash,
      });
      try {
        const raw = await redis.get(key);
        if (raw) {
          metricsMap.set(def.key, JSON.parse(raw) as MetricResult);
          continue;
        }
      } catch {
        // Fallback silently to live PostgreSQL query
      }
    }
    uncachedWidgets.push(def);
  }

  if (uncachedWidgets.length > 0) {
    await withTenantTransaction(
      prisma,
      {
        schoolId: resolved.context.schoolId,
        branchId: resolved.context.branchId ?? undefined,
        academicSessionId: resolved.context.academicSessionId ?? undefined,
        actorId: resolved.context.userId,
        actorMembershipId: resolved.context.membershipId,
      },
      async (tx) => {
        // Execute independent aggregate queries safely in parallel inside tenant transaction
        const results = await Promise.all(
          uncachedWidgets.map(async (def) => ({
            def,
            metric: await computeWidgetMetric(tx, resolved, def, dateRange, schoolToday),
          })),
        );
        for (const { def, metric } of results) {
          metricsMap.set(def.key, metric);
          if (redis && metric.status === "AVAILABLE") {
            const key = dashboardCacheKey({
              environment: getCacheEnvironment(),
              schoolId: resolved.context.schoolId,
              branchScope: branchScopeKey,
              academicSessionId: sessionKey,
              dateRangeKey: metricDateKey(def),
              metricKey: def.key,
              permissionScopeHash: scopeHash,
            });
            try {
              await redis.set(key, JSON.stringify(metric), "EX", Math.min(300, Math.max(30, def.refreshPolicySeconds)));
            } catch {
              // Cache write errors never fail dashboard load
            }
          }
        }
      },
    );
  }

  const widgets: RenderedDashboardWidget[] = layoutWidgets
    .map((item) => {
      const def = getDashboardWidgetDefinition(item.widgetKey);
      if (!def) return null;
      return {
        widgetKey: def.key,
        title: def.title,
        description: def.description,
        category: def.category,
        kind: def.kind,
        implementationStatus: def.implementationStatus,
        supportsDateFilter: def.supportsDateFilter,
        supportedScope: def.supportedScope,
        size: item.size,
        supportedSizes: def.supportedSizes,
        order: item.order,
        visible: item.visible,
        metric: metricsMap.get(def.key) ?? {
          status: "UNAVAILABLE",
          reason: def.emptyLabel,
          calculatedAt: new Date().toISOString(),
          definition: def.description,
        },
      };
    })
    .filter((w): w is RenderedDashboardWidget => Boolean(w));

  const availableCatalog = getPermittedAvailableWidgets({
    permissions: permissionsSet,
    enabledFeatures: featuresSet,
    branchScopeMode: resolved.context.branchScopeMode,
    hasSchoolWideAccess: resolved.context.hasSchoolWideAccess,
  }).map((w) => ({
    key: w.key,
    title: w.title,
    description: w.description,
    category: w.category,
    implementationStatus: w.implementationStatus,
    defaultSize: w.defaultSize,
    supportedSizes: w.supportedSizes,
  }));

  const quickActions = resolveAvailableQuickActions({
    schoolStatus: resolved.context.schoolStatus,
    permissions: permissionsSet,
    enabledFeatures: featuresSet,
  });

  // Expose only presets matching user roles + generic custom role so preset selection never implies escalation
  const roleKeysSet = new Set(resolved.context.roleKeys);
  const availablePresets = dashboardPresetRegistry
    .filter((p) => p.key === defaultPresetKey || p.key === "CUSTOM_ROLE" || roleKeysSet.has(p.key))
    .map((p) => ({
      key: p.key,
      label: p.label,
      description: p.description,
    }));

  return {
    presetKey: preset.key,
    presetLabel: preset.label,
    isCustomized: Boolean(savedWidgetsParsed && savedWidgetsParsed.length > 0 && !requestedPreset),
    dateRange: {
      preset: dateRange.preset,
      label: dateRange.label,
      timezone: dateRange.timezone,
      startIso: dateRange.startIso,
      endIso: dateRange.endIso,
      cacheKey: dateRange.cacheKey,
    },
    availablePresets,
    widgets,
    availableCatalog,
    quickActions,
  };
}

export async function getDashboardPreferences(actor: VerifiedSchoolActor) {
  const resolved = await resolveSchoolWorkspaceContext({ actor });
  if (resolved.status !== "READY") {
    throw new DashboardServiceError(resolved.message, 403, resolved.status);
  }
  const rows = await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: resolved.context.schoolId,
      actorId: resolved.context.userId,
      actorMembershipId: resolved.context.membershipId,
    },
    async (tx) =>
      tx.$queryRaw<
        Array<{ preset_key: string; layout_config: unknown; default_date_range: string; updated_at: Date }>
      >`
        SELECT "preset_key", "layout_config", "default_date_range", "updated_at"
        FROM "dashboard_preferences"
        WHERE "school_id" = ${resolved.context.schoolId}::uuid
          AND "membership_id" = ${resolved.context.membershipId}::uuid
        LIMIT 1
      `.catch(() => []),
  );
  return rows[0] ?? {
    preset_key: "AUTO",
    layout_config: {},
    default_date_range: "this_month",
    updated_at: null,
  };
}

const saveDashboardPrefSchema = z
  .object({
    presetKey: z.string().trim().min(2).max(64).default("AUTO"),
    defaultDateRange: z.enum(dashboardDateFilterPresets).default("this_month"),
    resetToDefault: z.boolean().optional(),
    widgets: z
      .array(
        z
          .object({
            widgetKey: z.string().trim().min(2).max(80),
            size: z.enum(["sm", "md", "lg", "full"]),
            order: z.number().int().min(1).max(100),
            visible: z.boolean().default(true),
          })
          .strict(),
      )
      .max(30)
      .optional(),
  })
  .strict();

export async function saveDashboardPreferences(actor: VerifiedSchoolActor, rawBody: unknown) {
  const resolved = await resolveSchoolWorkspaceContext({ actor });
  if (resolved.status !== "READY") {
    throw new DashboardServiceError(resolved.message, 403, resolved.status);
  }
  const permissionsSet = new Set(resolved.context.permissions);
  if (!permissionsSet.has("school.dashboard.customize") && !permissionsSet.has("school.dashboard.view")) {
    throw new DashboardServiceError("Dashboard customization is not permitted.", 403, "FORBIDDEN");
  }

  const parsed = saveDashboardPrefSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new DashboardServiceError("Invalid dashboard layout preference payload.", 400, "INVALID_INPUT");
  }

  const featuresSet = new Set(resolved.context.enabledFeatures);

  // Strictly reject unauthorized widgets rather than silently ignoring tampering attempts
  if (parsed.data.widgets && !parsed.data.resetToDefault) {
    if (!permissionsSet.has("school.dashboard.customize")) {
      throw new DashboardServiceError("Missing school.dashboard.customize permission.", 403, "FORBIDDEN");
    }
    for (const item of parsed.data.widgets) {
      const def = getDashboardWidgetDefinition(item.widgetKey);
      if (!def) {
        throw new DashboardServiceError(`Unknown widget key: ${item.widgetKey}`, 400, "UNKNOWN_WIDGET");
      }
      const permitted = isWidgetPermittedForSubject(def, {
        permissions: permissionsSet,
        enabledFeatures: featuresSet,
        branchScopeMode: resolved.context.branchScopeMode,
        hasSchoolWideAccess: resolved.context.hasSchoolWideAccess,
      });
      if (!permitted.allowed) {
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId: resolved.context.schoolId, actorId: resolved.context.userId, actorMembershipId: resolved.context.membershipId },
          async (tx) => {
            await writeAuditEvent(tx, {
              schoolId: resolved.context.schoolId,
              actorId: resolved.context.userId,
              actorMembershipId: resolved.context.membershipId,
              action: "dashboard.customization.rejected",
              entityType: "dashboard_preference",
              entityId: def.key,
              metadata: { reason: permitted.reason ?? "unauthorized_widget" },
            });
          },
        );
        throw new DashboardServiceError(
          `Widget "${def.key}" is not authorized for your current role or subscription.`,
          403,
          "FORBIDDEN",
        );
      }
    }
  }

  const allowedPresets = new Set<string>([
    "AUTO",
    "CUSTOM_ROLE",
    resolveDefaultPresetKey(resolved.context.roleKeys),
    ...resolved.context.roleKeys,
  ]);
  const presetKey = allowedPresets.has(parsed.data.presetKey)
    ? parsed.data.presetKey
    : "AUTO";

  const layoutConfig = parsed.data.resetToDefault
    ? {}
    : { widgets: parsed.data.widgets ?? [] };

  await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: resolved.context.schoolId,
      actorId: actor.userId,
      actorMembershipId: resolved.context.membershipId,
    },
    async (tx) => {
      await tx.$executeRaw`
        INSERT INTO "dashboard_preferences" (
          "id", "school_id", "membership_id", "preset_key", "layout_config", "default_date_range", "updated_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${resolved.context.schoolId}::uuid, ${resolved.context.membershipId}::uuid,
          ${presetKey}, ${JSON.stringify(layoutConfig)}::jsonb, ${parsed.data.defaultDateRange}, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("school_id", "membership_id") DO UPDATE SET
          "preset_key" = EXCLUDED."preset_key",
          "layout_config" = EXCLUDED."layout_config",
          "default_date_range" = EXCLUDED."default_date_range",
          "updated_at" = CURRENT_TIMESTAMP
      `;
    },
  );

  return getAuthorizedDashboardPayload({
    workspace: resolved,
    dateRangePreset: parsed.data.defaultDateRange,
  });
}

export async function getWidgetCatalogAndMetricDefinitions(actor: VerifiedSchoolActor) {
  const resolved = await resolveSchoolWorkspaceContext({ actor });
  if (resolved.status !== "READY") {
    throw new DashboardServiceError(resolved.message, 403, resolved.status);
  }
  const permissionsSet = new Set(resolved.context.permissions);
  const featuresSet = new Set(resolved.context.enabledFeatures);

  return dashboardWidgetRegistry.map((w) => {
    const access = isWidgetPermittedForSubject(w, {
      permissions: permissionsSet,
      enabledFeatures: featuresSet,
      branchScopeMode: resolved.context.branchScopeMode,
      hasSchoolWideAccess: resolved.context.hasSchoolWideAccess,
    });
    return {
      key: w.key,
      title: w.title,
      description: w.description,
      category: w.category,
      implementationStatus: w.implementationStatus,
      supportedScope: w.supportedScope,
      supportsDateFilter: w.supportsDateFilter,
      dataProviderId: w.dataProviderId,
      permitted: access.allowed,
      denialReason: access.reason ?? null,
    };
  });
}
