import "server-only";
import Redis from "ioredis";
import {
  invalidateSchoolAutomationCache,
  invalidateSchoolDashboardCache,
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
import type {
  AutomationApprovalStatus,
  AutomationExecutionStatus,
  AutomationFailureClass,
  AutomationNodeCategory,
  AutomationScheduleMissedPolicy,
  AutomationTriggerKind,
  AutomationWorkflowStatus,
} from "@arclivo/automation/types";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class AutomationServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AutomationServiceError";
  }
}

export interface AutomationTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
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

function getOptionalRedis(): Redis | undefined {
  const url = process.env.REDIS_URL;
  if (!url) return undefined;
  try {
    return new Redis(url, {
      lazyConnect: true,
      connectTimeout: 500,
      maxRetriesPerRequest: 1,
    });
  } catch {
    return undefined;
  }
}

export async function runAutomationTransaction<T>(
  requiredPermissions: string[],
  handler: (tx: Prisma.TransactionClient, scope: AutomationTransactionScope) => Promise<T>,
  options?: {
    requireFeatureKey?: string;
    allowSuspendedSchoolReadOnly?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new AutomationServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new AutomationServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_NOT_READY",
    );
  }
  const workspace = resolved.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new AutomationServiceError(
      "School account is suspended; automation mutations are disabled.",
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
        throw new AutomationServiceError(
          `Forbidden: requires one of ${requiredPermissions.join(", ")}`,
          403,
          "FORBIDDEN",
        );
      }

      const [summary, entitlementRows] = await Promise.all([
        getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor),
        getSchoolFeatureEntitlements(tx, { schoolId: actor.schoolId! }).catch(() => []),
      ]);

      const enabledFeatures = new Set<string>(
        Array.isArray(entitlementRows)
          ? entitlementRows.filter((e) => e.enabled).map((e) => e.key)
          : [],
      );

      if (options?.requireFeatureKey && entitlementRows.length > 0 && !enabledFeatures.has(options.requireFeatureKey)) {
        const explicitEntry = entitlementRows.find((e) => e.key === options.requireFeatureKey);
        if (explicitEntry && !explicitEntry.enabled) {
          throw new AutomationServiceError(
            `Subscription feature "${options.requireFeatureKey}" is required.`,
            403,
            "FEATURE_NOT_ENTITLED",
          );
        }
      }
      // Guarantee automation core feature marker when no explicit gating disables it
      if (!entitlementRows.some((e) => e.key === "automation")) {
        enabledFeatures.add("automation");
      }

      const branchGrantIds = Array.from(
        new Set(summary.grants.map((g) => g.branchId).filter((b): b is string => Boolean(b))),
      );
      const permissions = new Set(summary.grants.map((g) => g.permissionKey));
      const hasSchoolWideAccess = summary.grants.some((g) => g.scopes.includes("SCHOOL"));

      const scope: AutomationTransactionScope = {
        actor,
        workspace,
        schoolId: actor.schoolId!,
        actorId: actor.userId,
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

export async function recordAutomationAudit(
  tx: Prisma.TransactionClient,
  scope: { schoolId: string; actorId?: string | null; actorMembershipId?: string | null },
  input: {
    action: string;
    entityType: string;
    entityId?: string | null;
    correlationId?: string | null;
    serviceIdentityId?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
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
    tx.automationAuditEvent.create({
      data: {
        schoolId: scope.schoolId,
        actorUserId: scope.actorId ?? null,
        serviceIdentityId: input.serviceIdentityId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        correlationId: input.correlationId ?? null,
        metadataJson: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    }),
  ]);
}

export async function invalidateAutomationCaches(schoolId: string) {
  const redis = getOptionalRedis();
  if (!redis) return;
  const env = (
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development"
  ) as "development" | "test" | "production";
  try {
    await redis.connect().catch(() => undefined);
    const cacheClient = redis as unknown as RedisCacheClient & {
      scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
    };
    await Promise.allSettled([
      invalidateSchoolAutomationCache(cacheClient, env, schoolId),
      invalidateSchoolDashboardCache(cacheClient, env, schoolId),
    ]);
  } finally {
    redis.disconnect();
  }
}

export function serializeAutomationBigInt<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
  ) as T;
}

export function toPrismaWorkflowStatus(v: AutomationWorkflowStatus): $Enums.AutomationWorkflowStatus {
  return $Enums.AutomationWorkflowStatus[v];
}
export function toPrismaNodeCategory(v: AutomationNodeCategory): $Enums.AutomationNodeCategory {
  return $Enums.AutomationNodeCategory[v];
}
export function toPrismaTriggerKind(v: AutomationTriggerKind): $Enums.AutomationTriggerKind {
  return $Enums.AutomationTriggerKind[v];
}
export function toPrismaMissedPolicy(v: AutomationScheduleMissedPolicy): $Enums.AutomationScheduleMissedPolicy {
  return $Enums.AutomationScheduleMissedPolicy[v];
}
export function toPrismaExecutionStatus(v: AutomationExecutionStatus): $Enums.AutomationExecutionStatus {
  return $Enums.AutomationExecutionStatus[v];
}
export function toPrismaFailureClass(v: AutomationFailureClass): $Enums.AutomationFailureClass {
  return $Enums.AutomationFailureClass[v];
}
export function toPrismaApprovalStatus(v: AutomationApprovalStatus): $Enums.AutomationApprovalStatus {
  return $Enums.AutomationApprovalStatus[v];
}
