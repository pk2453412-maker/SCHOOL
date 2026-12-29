import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import Redis from "ioredis";
import { dirname } from "node:path";
import { invalidateSchoolDashboardCache } from "@arclivo/cache";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  createAcademicPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolveAcademicPrivateStoragePath,
  type AcademicPrivateBucket,
} from "@arclivo/storage";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolWorkspaceContext, type SchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export class AcademicsServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AcademicsServiceError";
  }
}

export interface AcademicsTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  permissions: Set<string>;
  scopedPermissions: Set<string>;
  employeeId: string | null;
  isTeacherAssigned: boolean;
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
  timezone: string;
}

export async function runAcademicsTransaction<T>(
  requiredPermission: string,
  callback: (tx: Prisma.TransactionClient, scope: AcademicsTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
    requireFeatureKey?: "timetable";
    allowTeacherAssignedScope?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new AcademicsServiceError("A verified school workspace session is required.", 401, "UNAUTHENTICATED");
  }

  const workspace = await getSchoolWorkspaceContext();
  if (!workspace || workspace.schoolId !== actor.schoolId) {
    throw new AcademicsServiceError("Active school workspace context is unavailable.", 403, "WORKSPACE_UNAVAILABLE");
  }

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new AcademicsServiceError("This school workspace is currently suspended.", 403, "SCHOOL_SUSPENDED");
  }

  const tenantContext = {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  };

  return withTenantTransaction(getPrismaClient(), tenantContext, async (tx) => {
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
    const scopedPermissions = new Set((summary.scopedGrants ?? []).map((g) => g.permissionKey));
    const decision = await authorizeSchoolPermissionInTransaction(tx, {
      actor,
      permission: requiredPermission,
      branchId: options?.requestedBranchId ?? workspace.branchId ?? undefined,
    });

    const empLink = await tx.employeeAccountLink.findFirst({
      where: {
        schoolId: actor.schoolId!,
        userId: actor.userId,
        membershipId: actor.membershipId!,
        status: "ACTIVE",
      },
      select: { employeeId: true },
    });

    let authorized = decision.allowed;
    let isTeacherAssigned = false;
    if (!authorized && options?.allowTeacherAssignedScope && empLink) {
      const hasScoped = (summary.scopedGrants ?? []).some(
        (grant) =>
          grant.permissionKey === requiredPermission &&
          grant.scopes.some((s) => s === "ASSIGNED" || s === "CLASS" || s === "SUBJECT"),
      );
      if (hasScoped) {
        authorized = true;
        isTeacherAssigned = true;
      }
    }

    if (!authorized) {
      throw new AcademicsServiceError("You do not have permission to perform this academic operation.", 403, "FORBIDDEN");
    }

    const permissions = new Set<string>([
      ...summary.grants.map((grant) => grant.permissionKey),
      ...(isTeacherAssigned ? Array.from(scopedPermissions) : []),
    ]);
    const assignedBranches =
      isTeacherAssigned && empLink
        ? await tx.teacherAcademicAssignment.findMany({
            where: {
              schoolId: actor.schoolId!,
              employeeId: empLink.employeeId,
              status: "ACTIVE",
              ...(workspace.academicSessionId
                ? { academicSessionId: workspace.academicSessionId }
                : {}),
            },
            select: { branchId: true },
            distinct: ["branchId"],
            take: 200,
          })
        : [];
    const authorizedBranchIds = [...new Set([
      ...summary.grants.map((grant) => grant.branchId).filter((branchId): branchId is string => Boolean(branchId)),
      ...assignedBranches.map((b) => b.branchId),
    ])];
    const hasSchoolWideAccess = summary.grants.some((grant) => grant.scopes.includes("SCHOOL"));

    if (options?.requestedBranchId) {
      const allowedBranch =
        hasSchoolWideAccess || authorizedBranchIds.includes(options.requestedBranchId);
      if (!allowedBranch) {
        throw new AcademicsServiceError("You are not authorized for the requested school branch.", 403, "BRANCH_FORBIDDEN");
      }
    }

    if (options?.requireFeatureKey) {
      const entitlements = await getSchoolFeatureEntitlements(tx, { schoolId: actor.schoolId! }).catch(() => []);
      const requiredFeature = entitlements.find((feature) => feature.key === options.requireFeatureKey);
      if (requiredFeature && !requiredFeature.enabled) {
        throw new AcademicsServiceError(
          `Active subscription does not include the ${options.requireFeatureKey} entitlement.`,
          403,
          "FEATURE_NOT_ENTITLED",
        );
      }
    }

    const scope: AcademicsTransactionScope = {
      actor,
      workspace,
      schoolId: actor.schoolId!,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId!,
      permissions,
      scopedPermissions,
      employeeId: empLink?.employeeId ?? null,
      isTeacherAssigned,
      authorizedBranchIds,
      hasSchoolWideAccess,
      activeBranchId: options?.ignoreWorkspaceBranchCookie ? null : workspace.branchId,
      branchScopeMode: workspace.branchScopeMode,
      activeAcademicSessionId: workspace.academicSessionId ?? null,
      timezone: workspace.timezone,
    };

    return callback(tx, scope);
  });
}

export function assertAcademicBranchAuthorized(scope: AcademicsTransactionScope, branchId: string | null | undefined) {
  if (!branchId) return;
  if (scope.hasSchoolWideAccess) return;
  if (!scope.authorizedBranchIds.includes(branchId)) {
    throw new AcademicsServiceError("Branch access denied for this academic record.", 403, "BRANCH_FORBIDDEN");
  }
}

export function getAllowedAcademicBranchFilterList(
  scope: AcademicsTransactionScope,
  requestedBranchId?: string | null,
): string[] | null {
  if (requestedBranchId) {
    assertAcademicBranchAuthorized(scope, requestedBranchId);
    return [requestedBranchId];
  }
  if (scope.branchScopeMode === "SINGLE_BRANCH" && scope.activeBranchId) {
    return [scope.activeBranchId];
  }
  if (scope.hasSchoolWideAccess) {
    return null;
  }
  return scope.authorizedBranchIds;
}

export async function requireUnlockedAcademicSessionInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  academicSessionId: string,
): Promise<{ id: string; name: string; status: string; isLocked: boolean }> {
  const rows = await tx.$queryRaw<Array<{ id: string; name: string; status: string; is_locked: boolean }>>`
    SELECT "id"::text, "name", "status"::text, "is_locked"
    FROM "academic_sessions"
    WHERE "school_id" = ${schoolId}::uuid
      AND "id" = ${academicSessionId}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) {
    throw new AcademicsServiceError("Academic session not found for this school.", 404, "SESSION_NOT_FOUND");
  }
  if (row.is_locked || row.status === "ARCHIVED") {
    throw new AcademicsServiceError(
      `Academic session "${row.name}" is locked/archived and cannot be mutated.`,
      409,
      "SESSION_LOCKED",
    );
  }
  return { id: row.id, name: row.name, status: row.status, isLocked: row.is_locked };
}

export async function invalidateAcademicsWorkspaceCaches(schoolId: string): Promise<void> {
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
    // Cache fallback silently ignored when offline
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}

export async function recordAcademicAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<AcademicsTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
  event: {
    action: string;
    entityType: string;
    entityId?: string;
    metadata?: Record<string, string | number | boolean | null | undefined>;
  },
): Promise<void> {
  const cleanMeta: Record<string, string | number | boolean> = {};
  if (event.metadata) {
    for (const [k, v] of Object.entries(event.metadata)) {
      if (v !== null && v !== undefined && !/(password|secret|token|credential|payment|student|staff)/i.test(k)) {
        cleanMeta[k] = v;
      }
    }
  }
  await writeAuditEvent(
    tx,
    {
      schoolId: scope.schoolId,
      actorId: scope.actorId,
      actorMembershipId: scope.actorMembershipId,
    },
    {
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      metadata: cleanMeta,
    },
  );
}

export async function allocateAcademicSequence(
  tx: Prisma.TransactionClient,
  scope: Pick<AcademicsTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
  input: { seriesKey: string; prefix: string; padding: number },
): Promise<number> {
  const raw: unknown = await nextTenantNumber(
    tx,
    {
      schoolId: scope.schoolId,
      actorId: scope.actorId,
      actorMembershipId: scope.actorMembershipId,
    },
    input,
  );
  if (typeof raw === "string") {
    return Number(raw.match(/(\d+)$/)?.[1] ?? 1);
  }
  if (raw && typeof raw === "object") {
    const obj = raw as { value?: unknown; sequenceNumber?: unknown };
    return Number(obj.value ?? obj.sequenceNumber ?? 1);
  }
  return 1;
}

export async function writeAcademicPrivateFile(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bucket: AcademicPrivateBucket,
  bytes: Uint8Array | Buffer,
): Promise<{ fileId: string; storageKey: string; absPath: string }> {
  const root = getStorageRoot();
  const { fileId, storageKey } = createAcademicPrivateStorageKey(schoolId, bucket);
  const absPath = resolveAcademicPrivateStoragePath(root, schoolId, bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeSchoolFiles(tx, schoolId, [{ path: absPath, bytes }], AcademicsServiceError);
  return { fileId, storageKey, absPath };
}
