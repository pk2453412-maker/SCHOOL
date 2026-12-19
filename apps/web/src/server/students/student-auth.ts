import "server-only";
import Redis from "ioredis";
import { invalidateSchoolDashboardCache } from "@arclivo/cache";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolWorkspaceContext, type SchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export class StudentServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "StudentServiceError";
  }
}

export interface StudentTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  permissions: Set<string>;
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
  timezone: string;
}

export async function runStudentTransaction<T>(
  requiredPermission: string,
  callback: (tx: Prisma.TransactionClient, scope: StudentTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requireUnlockedSessionId?: string | null;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new StudentServiceError("A verified school workspace session is required.", 401, "UNAUTHENTICATED");
  }

  const workspace = await getSchoolWorkspaceContext();
  if (!workspace || workspace.schoolId !== actor.schoolId) {
    throw new StudentServiceError("Active school workspace context is unavailable.", 403, "WORKSPACE_UNAVAILABLE");
  }

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new StudentServiceError("This school workspace is currently suspended.", 403, "SCHOOL_SUSPENDED");
  }

  const tenantContext = {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  };

  return withTenantTransaction(getPrismaClient(), tenantContext, async (tx) => {
    const decision = await authorizeSchoolPermissionInTransaction(tx, {
      actor,
      permission: requiredPermission,
      branchId: options?.requestedBranchId ?? workspace.branchId ?? undefined,
    });

    if (!decision.allowed) {
      throw new StudentServiceError("You do not have permission to perform this student action.", 403, "FORBIDDEN");
    }

    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
    const matchingGrants = summary.grants.filter((grant) => grant.permissionKey === requiredPermission);
    const hasStaffStudentScope = matchingGrants.some((grant) =>
      grant.scopes.some((s) => s !== "OWN" && s !== "LINKED"),
    );
    if (!hasStaffStudentScope) {
      throw new StudentServiceError(
        "Self-service student and guardian accounts must use scoped portal endpoints.",
        403,
        "FORBIDDEN",
      );
    }
    const permissions = new Set<string>(summary.grants.map((grant) => grant.permissionKey));
    const authorizedBranchIds = [...new Set(
      summary.grants.map((grant) => grant.branchId).filter((branchId): branchId is string => Boolean(branchId)),
    )];
    const hasSchoolWideAccess = summary.grants.some((grant) => grant.scopes.includes("SCHOOL"));

    if (options?.requestedBranchId) {
      const allowedBranch =
        hasSchoolWideAccess || authorizedBranchIds.includes(options.requestedBranchId);
      if (!allowedBranch) {
        throw new StudentServiceError("You are not authorized for the requested school branch.", 403, "BRANCH_FORBIDDEN");
      }
    }

    if (options?.requireUnlockedSessionId) {
      const sessionRows = await tx.$queryRaw<Array<{ id: string; is_locked: boolean; status: string }>>`
        SELECT "id"::text, "is_locked", "status"::text
        FROM "academic_sessions"
        WHERE "id" = ${options.requireUnlockedSessionId}::uuid
          AND "school_id" = ${actor.schoolId}::uuid
        LIMIT 1
      `;
      const targetSession = sessionRows[0];
      if (!targetSession) {
        throw new StudentServiceError("Target academic session does not exist for this school.", 404, "SESSION_NOT_FOUND");
      }
      if (targetSession.is_locked || targetSession.status === "ARCHIVED" || targetSession.status === "COMPLETED") {
        throw new StudentServiceError(
          "Selected academic session is locked or archived; academic placement changes are blocked.",
          409,
          "SESSION_LOCKED",
        );
      }
    }

    const scope: StudentTransactionScope = {
      actor,
      workspace,
      schoolId: actor.schoolId!,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId!,
      permissions,
      authorizedBranchIds,
      hasSchoolWideAccess,
      activeBranchId: options?.ignoreWorkspaceBranchCookie ? null : workspace.branchId,
      branchScopeMode: workspace.branchScopeMode,
      activeAcademicSessionId: workspace.academicSessionId,
      timezone: workspace.timezone,
    };

    return callback(tx, scope);
  });
}

export function assertBranchAuthorized(scope: StudentTransactionScope, branchId: string | null | undefined) {
  if (!branchId) return;
  if (scope.hasSchoolWideAccess) return;
  if (!scope.authorizedBranchIds.includes(branchId)) {
    throw new StudentServiceError("Branch access denied.", 403, "BRANCH_FORBIDDEN");
  }
}

export function getAllowedBranchFilterList(scope: StudentTransactionScope, requestedBranchId?: string | null): string[] | null {
  if (requestedBranchId) {
    assertBranchAuthorized(scope, requestedBranchId);
    return [requestedBranchId];
  }
  if (scope.branchScopeMode === "SINGLE_BRANCH" && scope.activeBranchId) {
    return [scope.activeBranchId];
  }
  if (scope.hasSchoolWideAccess) {
    return null; // All school branches allowed
  }
  return scope.authorizedBranchIds;
}

export async function invalidateStudentWorkspaceCaches(schoolId: string): Promise<void> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl || (!redisUrl.startsWith("redis://") && !redisUrl.startsWith("rediss://"))) {
    return;
  }
  const env: "development" | "test" | "production" =
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development";
  const redis = new Redis(redisUrl, { lazyConnect: true, connectTimeout: 800, maxRetriesPerRequest: 1 });
  try {
    await redis.connect();
    await invalidateSchoolDashboardCache({
      get: (key) => redis.get(key),
      set: (key, value, mode, ttl) => redis.set(key, value, mode, ttl),
      del: (...keys) => redis.del(...keys),
      scan: (cursor, ...args) => redis.scan(cursor, ...args as ["MATCH", string, "COUNT", string]),
    }, env, schoolId);
  } catch {
    // Cache invalidation fallback when Redis is unavailable
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}
