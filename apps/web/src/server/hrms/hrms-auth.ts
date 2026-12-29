import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import Redis from "ioredis";
import { dirname } from "node:path";
import { invalidateSchoolDashboardCache } from "@arclivo/cache";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  createEmployeePrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolveEmployeePrivateStoragePath,
  type EmployeePrivateBucket,
} from "@arclivo/storage";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolWorkspaceContext, type SchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export class HrmsServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "HrmsServiceError";
  }
}

export interface HrmsTransactionScope {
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
  timezone: string;
  schoolName: string;
  schoolCode: string;
}

export async function runHrmsTransaction<T>(
  requiredPermission: string,
  callback: (tx: Prisma.TransactionClient, scope: HrmsTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new HrmsServiceError("A verified school workspace session is required.", 401, "UNAUTHENTICATED");
  }

  const workspace = await getSchoolWorkspaceContext();
  if (!workspace || workspace.schoolId !== actor.schoolId) {
    throw new HrmsServiceError("Active school workspace context is unavailable.", 403, "WORKSPACE_UNAVAILABLE");
  }

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new HrmsServiceError("This school workspace is currently suspended.", 403, "SCHOOL_SUSPENDED");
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
      throw new HrmsServiceError("You do not have permission to perform this HR action.", 403, "FORBIDDEN");
    }

    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
    const schoolRecord = await tx.school.findUnique({
      where: { id: actor.schoolId! },
      select: { name: true, schoolCode: true },
    });
    if (!schoolRecord) throw new HrmsServiceError("School workspace was not found.", 404, "SCHOOL_NOT_FOUND");
    const permissions = new Set<string>(summary.grants.map((grant) => grant.permissionKey));
    const authorizedBranchIds = [...new Set(
      summary.grants.map((grant) => grant.branchId).filter((branchId): branchId is string => Boolean(branchId)),
    )];
    const hasSchoolWideAccess = summary.grants.some((grant) => grant.scopes.includes("SCHOOL"));

    if (options?.requestedBranchId) {
      const allowedBranch =
        hasSchoolWideAccess || authorizedBranchIds.includes(options.requestedBranchId);
      if (!allowedBranch) {
        throw new HrmsServiceError("You are not authorized for the requested school branch.", 403, "BRANCH_FORBIDDEN");
      }
    }

    const scope: HrmsTransactionScope = {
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
      timezone: workspace.timezone,
      schoolName: schoolRecord.name,
      schoolCode: schoolRecord.schoolCode,
    };

    return callback(tx, scope);
  });
}

export function assertEmployeeBranchAuthorized(scope: HrmsTransactionScope, branchId: string | null | undefined) {
  if (!branchId) return;
  if (scope.hasSchoolWideAccess) return;
  if (!scope.authorizedBranchIds.includes(branchId)) {
    throw new HrmsServiceError("Branch access denied for this employee record.", 403, "BRANCH_FORBIDDEN");
  }
}

export function getAllowedEmployeeBranchFilterList(
  scope: HrmsTransactionScope,
  requestedBranchId?: string | null,
): string[] | null {
  if (requestedBranchId) {
    assertEmployeeBranchAuthorized(scope, requestedBranchId);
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

export async function invalidateHrmsWorkspaceCaches(schoolId: string): Promise<void> {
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
    // Graceful degradation when Redis cache invalidation is unavailable
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}

export async function recordHrmsAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<HrmsTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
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
      if (v !== null && v !== undefined) {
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

export async function allocateHrmsSequence(
  tx: Prisma.TransactionClient,
  scope: Pick<HrmsTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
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

export async function writeHrmsPrivateFile(
  tx: Prisma.TransactionClient,
  schoolId: string,
  entityId: string,
  bucket: EmployeePrivateBucket,
  bytes: Uint8Array | Buffer,
): Promise<{ fileId: string; storageKey: string; absPath: string }> {
  const root = getStorageRoot();
  const { fileId, storageKey } = createEmployeePrivateStorageKey(schoolId, entityId, bucket);
  const absPath = resolveEmployeePrivateStoragePath(root, schoolId, entityId, bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeSchoolFiles(tx, schoolId, [{ path: absPath, bytes }], HrmsServiceError);
  return { fileId, storageKey, absPath };
}
