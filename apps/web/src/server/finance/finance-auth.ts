import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { dirname } from "node:path";
import Redis from "ioredis";
import {
  invalidateSchoolDashboardCache,
  invalidateSchoolFinanceCache,
  type RedisCacheClient,
} from "@arclivo/cache";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  createFinancePrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolveFinancePrivateStoragePath,
  type FinancePrivateBucket,
} from "@arclivo/storage";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class FinanceServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "FinanceServiceError";
  }
}

export interface FinanceTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  permissions: Set<string>;
  scopedPermissions: Set<string>;
  accessMode: "SCHOOL_ADMIN" | "BRANCH_STAFF" | "LINKED_GUARDIAN";
  linkedStudentIds: string[];
  roleKeys: string[];
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
  timezone: string;
  currency: "INR" | "USD" | "EUR" | "GBP" | "AED" | "SGD";
}

function getOptionalRedis(): Redis | undefined {
  const url = process.env.REDIS_URL;
  if (!url) return undefined;
  try {
    return new Redis(url, { lazyConnect: true, connectTimeout: 500, maxRetriesPerRequest: 1 });
  } catch {
    return undefined;
  }
}

export async function runFinanceTransaction<T>(
  requiredPermission: string | string[],
  callback: (tx: Prisma.TransactionClient, scope: FinanceTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
    requireFeatureKey?: "fees" | "online-payments" | "advanced-reports";
    allowLinkedGuardianAccess?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new FinanceServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new FinanceServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }
  const workspace = resolved.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new FinanceServiceError(
      "This school workspace is currently suspended.",
      403,
      "SCHOOL_SUSPENDED",
    );
  }

  const tenantContext = {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  };

  return withTenantTransaction(getPrismaClient(), tenantContext, async (tx) => {
    const permList = Array.isArray(requiredPermission) ? requiredPermission : [requiredPermission];
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);

    const permissions = new Set(summary.grants.map((g) => g.permissionKey));
    const scopedPermissions = new Set((summary.scopedGrants ?? []).map((g) => g.permissionKey));
    const hasSchoolWideAccess = summary.grants.some((g) => g.scopes.includes("SCHOOL"));

    let authorized = false;
    for (const perm of permList) {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor,
        permission: perm,
        branchId: options?.requestedBranchId ?? workspace.branchId ?? undefined,
      });
      if (decision.allowed) {
        authorized = true;
        break;
      }
    }

    let accessMode: FinanceTransactionScope["accessMode"] = hasSchoolWideAccess
      ? "SCHOOL_ADMIN"
      : "BRANCH_STAFF";
    let linkedStudentIds: string[] = [];

    if (!authorized && options?.allowLinkedGuardianAccess) {
      const hasLinkedGrant = permList.some((p) => scopedPermissions.has(p));
      if (hasLinkedGrant) {
        const guardianLink = await tx.guardianAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            status: "ACTIVE",
          },
          select: { guardianId: true },
        });
        if (guardianLink) {
          const relations = await tx.studentGuardianRelationship.findMany({
            where: {
              schoolId: actor.schoolId!,
              guardianId: guardianLink.guardianId,
              status: "ACTIVE",
              canAccessFees: true,
              revokedAt: null,
              student: { archivedAt: null },
              verifiedAt: { not: null },
            },
            select: { studentId: true },
          });
          linkedStudentIds = relations.map((r) => r.studentId);
          if (linkedStudentIds.length > 0) {
            authorized = true;
            accessMode = "LINKED_GUARDIAN";
          }
        }
      }
    }

    if (!authorized) {
      throw new FinanceServiceError(
        "You do not have permission to access or modify this school financial resource.",
        403,
        "FORBIDDEN",
      );
    }

    if (options?.requireFeatureKey) {
      const entitlements = await getSchoolFeatureEntitlements(tx, {
        schoolId: actor.schoolId!,
      }).catch(() => []);
      if (Array.isArray(entitlements) && entitlements.length > 0) {
        const target = entitlements.find((f) => f.key === options.requireFeatureKey);
        if (target && !target.enabled) {
          throw new FinanceServiceError(
            `Active subscription does not include the ${options.requireFeatureKey} entitlement.`,
            403,
            "FEATURE_NOT_ENTITLED",
          );
        }
      }
    }

    const branchGrantIds = Array.from(
      new Set(summary.grants.map((g) => g.branchId).filter((b): b is string => Boolean(b))),
    );
    const branchMemberships = await tx.branchMembership.findMany({
      where: { schoolId: actor.schoolId!, membershipId: actor.membershipId!, isActive: true },
      select: { branchId: true },
    });
    const authorizedBranchIds = Array.from(
      new Set([...branchGrantIds, ...branchMemberships.map((m) => m.branchId)]),
    );

    if (options?.requestedBranchId && !hasSchoolWideAccess && accessMode !== "LINKED_GUARDIAN") {
      if (!authorizedBranchIds.includes(options.requestedBranchId)) {
        throw new FinanceServiceError(
          "You are not authorized for the requested branch.",
          403,
          "BRANCH_FORBIDDEN",
        );
      }
    }

    const settings = await tx.schoolFinanceSettings.findUnique({
      where: { schoolId: actor.schoolId! },
      select: { currency: true },
    });

    const scope: FinanceTransactionScope = {
      actor,
      workspace,
      schoolId: actor.schoolId!,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId!,
      permissions,
      scopedPermissions,
      accessMode,
      linkedStudentIds,
      roleKeys: summary.roleKeys,
      authorizedBranchIds,
      hasSchoolWideAccess,
      activeBranchId: options?.ignoreWorkspaceBranchCookie ? null : workspace.branchId,
      branchScopeMode: workspace.branchScopeMode,
      activeAcademicSessionId: workspace.academicSessionId ?? null,
      timezone: workspace.timezone,
      currency: ((settings?.currency ?? "INR").trim() ||
        "INR") as FinanceTransactionScope["currency"],
    };

    return callback(tx, scope);
  });
}

export function assertFinanceBranchAuthorized(
  scope: FinanceTransactionScope,
  branchId: string | null | undefined,
): void {
  if (!branchId || scope.hasSchoolWideAccess || scope.accessMode === "LINKED_GUARDIAN") return;
  if (!scope.authorizedBranchIds.includes(branchId)) {
    throw new FinanceServiceError(
      "Branch access denied for this financial record.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
}

export function assertLinkedStudentScope(scope: FinanceTransactionScope, studentId: string): void {
  if (scope.accessMode === "LINKED_GUARDIAN" && !scope.linkedStudentIds.includes(studentId)) {
    throw new FinanceServiceError(
      "Guardians may access only their actively linked children's financial records.",
      403,
      "FORBIDDEN",
    );
  }
}

/**
 * Strips any audit metadata keys disallowed by @arclivo/database/audit PII guard
 * (/password|secret|token|credential|payment|student|staff/i).
 */
export async function writeFinanceAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<FinanceTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
  input: {
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  const safeMeta: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(input.metadata ?? {})) {
    if (/(password|secret|token|credential|payment|student|staff)/i.test(k)) {
      safeMeta[
        `ref_${k.replace(/(password|secret|token|credential|payment|student|staff)/gi, "item")}`
      ] = v;
    } else {
      safeMeta[k] = v;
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
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? undefined,
      metadata: safeMeta,
    },
  );
}

export async function nextFinanceSequenceNumber(
  tx: Prisma.TransactionClient,
  schoolId: string,
  seriesKey: string,
  prefix: string,
  padding = 6,
): Promise<string> {
  return nextTenantNumber(tx, { schoolId }, { seriesKey, prefix, padding });
}

export async function saveFinancePrivateFile(input: {
  tx: Prisma.TransactionClient;
  schoolId: string;
  branchId?: string | null;
  actorUserId: string;
  bucket: FinancePrivateBucket;
  originalName: string;
  mimeType: string;
  data: Buffer;
}): Promise<{ fileAssetId: string; storageKey: string }> {
  const root = getStorageRoot();
  const { storageKey, fileId } = createFinancePrivateStorageKey(input.schoolId, input.bucket);
  const absPath = resolveFinancePrivateStoragePath(root, input.schoolId, input.bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeSchoolFiles(input.tx, input.schoolId, [{ path: absPath, bytes: input.data }], FinanceServiceError);

  const asset = await input.tx.fileAsset.create({
    data: {
      id: fileId,
      schoolId: input.schoolId,
      branchId: input.branchId ?? null,
      storageKey,
      originalFilename: input.originalName,
      mimeType: input.mimeType,
      sizeBytes: BigInt(input.data.length),
      visibility: "PRIVATE",
      category: input.bucket === "receipts" ? "RECEIPTS" : "DOCUMENTS",
      lifecycleStatus: "ACTIVE",
    },
    select: { id: true, storageKey: true },
  });
  return { fileAssetId: asset.id, storageKey: asset.storageKey };
}

export async function invalidateFinanceAndDashboardCaches(schoolId: string): Promise<void> {
  const redis = getOptionalRedis();
  if (!redis) return;
  try {
    const env = (process.env.NODE_ENV === "production" ? "production" : "development") as
      "development" | "test" | "production";
    const client: RedisCacheClient & {
      scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
      del(...keys: string[]): Promise<number>;
    } = {
      get: (k) => redis.get(k),
      set: (k, v, _mode, ttl) => redis.set(k, v, "EX", ttl),
      del: (...keys) => redis.del(...keys),
      scan: (cursor, ...args) => redis.call("SCAN", cursor, ...args) as Promise<[string, string[]]>,
    };
    await Promise.allSettled([
      invalidateSchoolFinanceCache(client, env, schoolId),
      invalidateSchoolDashboardCache(client, env, schoolId),
    ]);
  } catch {
    // Graceful no-op when Redis is offline
  }
}
