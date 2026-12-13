import "server-only";
import Redis from "ioredis";
import {
  analyticsCacheKey,
  invalidateSchoolAnalyticsCache,
  type RedisCacheClient,
} from "@arclivo/cache";
import { writeAuditEvent } from "@arclivo/database/audit";
import { $Enums, getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import type { ReportVisualizationType as PkgVisualizationType } from "@arclivo/reporting";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class AnalyticsServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AnalyticsServiceError";
  }
}

export interface AnalyticsTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  schoolName: string;
  actorId: string;
  actorName: string;
  actorMembershipId: string;
  permissions: Set<string>;
  roleKeys: string[];
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
  enabledFeatures: Set<string>;
  timezone: string;
}

const VIZ_MAP: Record<PkgVisualizationType, $Enums.ReportVisualizationType> = {
  KPI_CARD: $Enums.ReportVisualizationType.KPI_NUMBER,
  KPI_COMPARISON_CARD: $Enums.ReportVisualizationType.KPI_COMPARISON,
  SPARKLINE: $Enums.ReportVisualizationType.KPI_SPARKLINE,
  BAR_CHART: $Enums.ReportVisualizationType.BAR_VERTICAL,
  HORIZONTAL_BAR_CHART: $Enums.ReportVisualizationType.BAR_HORIZONTAL,
  GROUPED_BAR_CHART: $Enums.ReportVisualizationType.BAR_GROUPED,
  STACKED_BAR_CHART: $Enums.ReportVisualizationType.BAR_STACKED,
  LINE_CHART: $Enums.ReportVisualizationType.LINE_SINGLE,
  MULTI_SERIES_LINE_CHART: $Enums.ReportVisualizationType.LINE_MULTI,
  AREA_CHART: $Enums.ReportVisualizationType.AREA_SINGLE,
  STACKED_AREA_CHART: $Enums.ReportVisualizationType.AREA_STACKED,
  PIE_CHART: $Enums.ReportVisualizationType.PIE,
  DONUT_CHART: $Enums.ReportVisualizationType.DONUT,
  SCATTER_PLOT: $Enums.ReportVisualizationType.SCATTER,
  RADAR_CHART: $Enums.ReportVisualizationType.RADAR,
  FUNNEL_CHART: $Enums.ReportVisualizationType.FUNNEL,
  HEATMAP: $Enums.ReportVisualizationType.HEATMAP,
  HISTOGRAM: $Enums.ReportVisualizationType.HISTOGRAM,
  WATERFALL_CHART: $Enums.ReportVisualizationType.WATERFALL,
  GAUGE_CARD: $Enums.ReportVisualizationType.GAUGE,
  PROGRESS_BAR: $Enums.ReportVisualizationType.TARGET_PROGRESS,
  DATA_TABLE: $Enums.ReportVisualizationType.DATA_TABLE,
  GROUPED_SUMMARY_TABLE: $Enums.ReportVisualizationType.BAR_PERCENT_STACKED,
  PIVOT_TABLE: $Enums.ReportVisualizationType.TREEMAP,
  COHORT_MATRIX: $Enums.ReportVisualizationType.BUBBLE,
};

export function toPrismaVisualizationType(v: string): $Enums.ReportVisualizationType {
  if (v in VIZ_MAP) {
    return VIZ_MAP[v as PkgVisualizationType];
  }
  if (v in $Enums.ReportVisualizationType) {
    return $Enums.ReportVisualizationType[v as keyof typeof $Enums.ReportVisualizationType];
  }
  return $Enums.ReportVisualizationType.DATA_TABLE;
}

export function getOptionalAnalyticsRedis(): Redis | undefined {
  const url = process.env.REDIS_URL;
  if (!url) return undefined;
  try {
    return new Redis(url, {
      lazyConnect: true,
      connectTimeout: 400,
      maxRetriesPerRequest: 1,
    });
  } catch {
    return undefined;
  }
}

export async function readCachedAnalyticsPayload<T>(
  schoolId: string,
  scopeHash: string,
  cacheSegment: string,
): Promise<T | null> {
  const redis = getOptionalAnalyticsRedis();
  if (!redis) return null;
  const env =
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development";
  try {
    await redis.connect().catch(() => undefined);
    const key = analyticsCacheKey({
      environment: env,
      schoolId,
      branchScope: "all",
      sessionScope: "all",
      datasetKey: cacheSegment.replace(/[^a-z0-9._-]/gi, "-").slice(0, 64),
      metricVersion: 1,
      permissionScopeHash: scopeHash,
    });
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  } finally {
    redis.disconnect();
  }
}

export async function writeCachedAnalyticsPayload(
  schoolId: string,
  scopeHash: string,
  cacheSegment: string,
  payload: unknown,
  ttlSeconds = 180,
): Promise<void> {
  const redis = getOptionalAnalyticsRedis();
  if (!redis) return;
  const env =
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development";
  try {
    await redis.connect().catch(() => undefined);
    const key = analyticsCacheKey({
      environment: env,
      schoolId,
      branchScope: "all",
      sessionScope: "all",
      datasetKey: cacheSegment.replace(/[^a-z0-9._-]/gi, "-").slice(0, 64),
      metricVersion: 1,
      permissionScopeHash: scopeHash,
    });
    await redis.set(key, JSON.stringify(payload), "EX", ttlSeconds);
  } catch {
    // Cache write failures never break live queries
  } finally {
    redis.disconnect();
  }
}

export async function invalidateAnalyticsCaches(schoolId: string): Promise<void> {
  const redis = getOptionalAnalyticsRedis();
  if (!redis) return;
  const env =
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development";
  try {
    await redis.connect().catch(() => undefined);
    const client = redis as unknown as RedisCacheClient & {
      scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    };
    await invalidateSchoolAnalyticsCache(client, env, schoolId);
  } catch {
    // Non-fatal
  } finally {
    redis.disconnect();
  }
}

export async function runAnalyticsTransaction<T>(
  requiredPermissions: string[],
  handler: (tx: Prisma.TransactionClient, scope: AnalyticsTransactionScope) => Promise<T>,
  options?: {
    requireFeatureKey?: string;
    allowSuspendedSchoolReadOnly?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new AnalyticsServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new AnalyticsServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_NOT_READY",
    );
  }
  const workspace = resolved.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new AnalyticsServiceError(
      "School account is suspended; analytics mutations are disabled.",
      403,
      "SCHOOL_SUSPENDED",
    );
  }

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      branchId:
        workspace.branchScopeMode === "SINGLE_BRANCH"
          ? (workspace.branchId ?? undefined)
          : undefined,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (tx) => {
      let authorized = false;
      for (const perm of requiredPermissions) {
        const res = await authorizeSchoolPermissionInTransaction(tx, {
          actor,
          permission: perm,
          branchId:
            workspace.branchScopeMode === "SINGLE_BRANCH"
              ? (workspace.branchId ?? undefined)
              : undefined,
        });
        if (res.allowed) {
          authorized = true;
          break;
        }
      }
      if (!authorized) {
        throw new AnalyticsServiceError(
          `Forbidden: requires one of ${requiredPermissions.join(", ")}`,
          403,
          "FORBIDDEN",
        );
      }

      const [summary, entitlementRows, schoolRow, userRow] = await Promise.all([
        getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor),
        getSchoolFeatureEntitlements(tx, { schoolId: actor.schoolId! }).catch(() => []),
        tx.school.findUnique({ where: { id: actor.schoolId! }, select: { name: true } }),
        tx.user.findUnique({
          where: { id: actor.userId },
          select: { displayName: true, email: true },
        }),
      ]);

      const enabledFeatures = new Set<string>(
        Array.isArray(entitlementRows)
          ? entitlementRows.filter((e) => e.enabled).map((e) => e.key)
          : [],
      );

      if (
        options?.requireFeatureKey &&
        entitlementRows.length > 0 &&
        !enabledFeatures.has(options.requireFeatureKey)
      ) {
        const explicit = entitlementRows.find((e) => e.key === options.requireFeatureKey);
        if (explicit && !explicit.enabled) {
          throw new AnalyticsServiceError(
            `Subscription feature "${options.requireFeatureKey}" is required.`,
            403,
            "FEATURE_NOT_ENTITLED",
          );
        }
      }

      const permissions = new Set(summary.grants.map((g) => g.permissionKey));
      const branchGrantIds = Array.from(
        new Set(summary.grants.map((g) => g.branchId).filter((b): b is string => Boolean(b))),
      );
      const hasSchoolWideAccess = summary.grants.some((g) => g.scopes.includes("SCHOOL"));

      const scope: AnalyticsTransactionScope = {
        actor,
        workspace,
        schoolId: actor.schoolId!,
        schoolName: schoolRow?.name ?? "School Workspace",
        actorId: actor.userId,
        actorName: userRow?.displayName ?? userRow?.email ?? actor.userId,
        actorMembershipId: actor.membershipId!,
        permissions,
        roleKeys: summary.roleKeys,
        authorizedBranchIds: branchGrantIds,
        hasSchoolWideAccess,
        activeBranchId: workspace.branchId,
        branchScopeMode: workspace.branchScopeMode,
        activeAcademicSessionId: workspace.academicSessionId ?? null,
        enabledFeatures,
        timezone: workspace.timezone || "Asia/Kolkata",
      };

      return handler(tx, scope);
    },
  );
}

export async function recordAnalyticsAudit(
  tx: Prisma.TransactionClient,
  scope: {
    schoolId: string;
    branchId?: string | null;
    actorId?: string | null;
    actorMembershipId?: string | null;
  },
  input: {
    action: string;
    entityType: string;
    entityId?: string | null;
    reportVersion?: number | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const safeMeta: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(input.metadata ?? {})) {
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      safeMeta[k] = v;
    }
  }
  await Promise.all([
    writeAuditEvent(
      tx,
      {
        schoolId: scope.schoolId,
        actorId: scope.actorId ?? undefined,
        actorMembershipId: scope.actorMembershipId ?? undefined,
      },
      {
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? undefined,
        metadata: safeMeta,
      },
    ),
    tx.analyticsAuditEvent.create({
      data: {
        schoolId: scope.schoolId,
        branchId: scope.branchId ?? null,
        actorUserId: scope.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        reportVersion: input.reportVersion ?? null,
        metadataJson: safeMeta as Prisma.InputJsonValue,
      },
    }),
  ]);
}

export function serializeAnalyticsBigInt<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
  ) as T;
}
