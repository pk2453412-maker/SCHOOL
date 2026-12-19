import "server-only";
import { open, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createHash } from "node:crypto";
import Redis from "ioredis";
import {
  invalidateSchoolDashboardCache,
  invalidateSchoolLmsCache,
  type RedisCacheClient,
} from "@arclivo/cache";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { evaluateLmsMediaUploadPolicy } from "@arclivo/lms/policies";
import { parseHttpByteRange } from "@arclivo/lms/videos";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  createLmsPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveLmsPrivateStoragePath,
  type LmsPrivateBucket,
} from "@arclivo/storage";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class LmsServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "LmsServiceError";
  }
}

export interface LmsTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  permissions: Set<string>;
  scopedPermissions: Set<string>;
  accessMode:
    "SCHOOL_ADMIN" | "BRANCH_STAFF" | "TEACHER_ASSIGNED" | "SELF_STUDENT" | "LINKED_GUARDIAN";
  employeeId: string | null;
  selfStudentId: string | null;
  linkedStudentIds: string[];
  roleKeys: string[];
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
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

export async function runLmsTransaction<T>(
  requiredPermission: string | string[],
  callback: (tx: Prisma.TransactionClient, scope: LmsTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
    requireFeatureKey?: "lms" | "homework";
    allowTeacherAssignedScope?: boolean;
    allowSelfStudentAccess?: boolean;
    allowLinkedGuardianAccess?: boolean;
    forcePersonalAccess?: "STUDENT" | "GUARDIAN";
    forceTeacherAssignedScope?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new LmsServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new LmsServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }
  const workspace = resolved.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new LmsServiceError(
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

    // Personal portal routes must keep their own capability context even when
    // the same user also has staff grants in this school.
    if (options?.forcePersonalAccess) authorized = false;

    const employeeLink = await tx.employeeAccountLink.findFirst({
      where: {
        schoolId: actor.schoolId!,
        userId: actor.userId,
        membershipId: actor.membershipId!,
        status: "ACTIVE",
      },
      select: { employeeId: true },
    });

    let accessMode: LmsTransactionScope["accessMode"] = hasSchoolWideAccess
      ? "SCHOOL_ADMIN"
      : "BRANCH_STAFF";
    let selfStudentId: string | null = null;
    let linkedStudentIds: string[] = [];

    if (
      !authorized &&
      !options?.forcePersonalAccess &&
      options?.allowTeacherAssignedScope &&
      employeeLink
    ) {
      const hasScopedTeacherGrant = permList.some(
        (p) => scopedPermissions.has(p) || permissions.has(p),
      );
      if (hasScopedTeacherGrant) {
        authorized = true;
        accessMode = "TEACHER_ASSIGNED";
      }
    }

    if (!authorized && options?.allowSelfStudentAccess) {
      const hasOwnGrant = permList.some((p) => scopedPermissions.has(p) || permissions.has(p));
      if (hasOwnGrant) {
        const studentLink = await tx.studentAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            status: "ACTIVE",
          },
          select: { studentId: true },
        });
        if (studentLink) {
          selfStudentId = studentLink.studentId;
          linkedStudentIds = [studentLink.studentId];
          authorized = true;
          accessMode = "SELF_STUDENT";
        }
      }
    }

    if (!authorized && options?.allowLinkedGuardianAccess) {
      const hasLinkedGrant = permList.some((p) => scopedPermissions.has(p) || permissions.has(p));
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
              canAccessAcademics: true,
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

    if (options?.forceTeacherAssignedScope) {
      const hasRequestedPermission = authorized;
      authorized = false;
      selfStudentId = null;
      linkedStudentIds = [];
      accessMode = hasSchoolWideAccess ? "SCHOOL_ADMIN" : "BRANCH_STAFF";

      if (hasRequestedPermission && employeeLink) {
        authorized = true;
        accessMode = "TEACHER_ASSIGNED";
      }
    }

    if (!authorized) {
      throw new LmsServiceError(
        "You do not have permission to access or modify this school LMS resource.",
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
          throw new LmsServiceError(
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
    const [assignedSubjectBranches, assignedClassBranches] =
      options?.allowTeacherAssignedScope && employeeLink
        ? await Promise.all([
            tx.teacherAcademicAssignment.findMany({
              where: {
                schoolId: actor.schoolId!,
                employeeId: employeeLink.employeeId,
                status: "ACTIVE",
                ...(workspace.academicSessionId
                  ? { academicSessionId: workspace.academicSessionId }
                  : {}),
              },
              select: { branchId: true },
              distinct: ["branchId"],
              take: 500,
            }),
            tx.classTeacherAssignment.findMany({
              where: {
                schoolId: actor.schoolId!,
                employeeId: employeeLink.employeeId,
                isActive: true,
                ...(workspace.academicSessionId
                  ? { academicSessionId: workspace.academicSessionId }
                  : {}),
              },
              select: { branchId: true },
              distinct: ["branchId"],
              take: 500,
            }),
          ])
        : [[], []];
    const authorizedBranchIds = Array.from(
      new Set([
        ...branchGrantIds,
        ...branchMemberships.map((m) => m.branchId),
        ...assignedSubjectBranches.map((assignment) => assignment.branchId),
        ...assignedClassBranches.map((assignment) => assignment.branchId),
      ]),
    );

    if (
      options?.requestedBranchId &&
      (!hasSchoolWideAccess || options?.forceTeacherAssignedScope) &&
      accessMode !== "SELF_STUDENT" &&
      accessMode !== "LINKED_GUARDIAN"
    ) {
      if (!authorizedBranchIds.includes(options.requestedBranchId)) {
        throw new LmsServiceError(
          "You are not authorized for the requested school branch.",
          403,
          "BRANCH_FORBIDDEN",
        );
      }
    }

    const scope: LmsTransactionScope = {
      actor,
      workspace,
      schoolId: actor.schoolId!,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId!,
      permissions,
      scopedPermissions,
      accessMode,
      employeeId: employeeLink?.employeeId ?? null,
      selfStudentId,
      linkedStudentIds,
      roleKeys: summary.roleKeys,
      authorizedBranchIds,
      hasSchoolWideAccess: options?.forceTeacherAssignedScope ? false : hasSchoolWideAccess,
      activeBranchId: options?.ignoreWorkspaceBranchCookie ? null : workspace.branchId,
      branchScopeMode: workspace.branchScopeMode,
      activeAcademicSessionId: workspace.academicSessionId ?? null,
      timezone: workspace.timezone,
    };

    return callback(tx, scope);
  });
}

export function assertLmsBranchAuthorized(
  scope: LmsTransactionScope,
  branchId: string | null | undefined,
): void {
  if (
    !branchId ||
    scope.hasSchoolWideAccess ||
    scope.accessMode === "SELF_STUDENT" ||
    scope.accessMode === "LINKED_GUARDIAN"
  ) {
    return;
  }
  if (!scope.authorizedBranchIds.includes(branchId)) {
    throw new LmsServiceError(
      "Branch access denied for this LMS resource.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
}

export async function getTeacherAssignedScopesInTx(
  tx: Prisma.TransactionClient,
  scope: Pick<LmsTransactionScope, "schoolId" | "employeeId" | "activeAcademicSessionId">,
) {
  if (!scope.employeeId) return [];
  return tx.teacherAcademicAssignment.findMany({
    where: {
      schoolId: scope.schoolId,
      employeeId: scope.employeeId,
      status: "ACTIVE",
      ...(scope.activeAcademicSessionId
        ? { academicSessionId: scope.activeAcademicSessionId }
        : {}),
    },
    select: {
      branchId: true,
      academicSessionId: true,
      academicClassId: true,
      sectionId: true,
      subjectId: true,
    },
    take: 250,
  });
}

export async function assertTeacherAssignedToLmsScope(
  tx: Prisma.TransactionClient,
  scope: LmsTransactionScope,
  input: {
    branchId?: string | null;
    academicSessionId?: string | null;
    academicClassId?: string | null;
    classSectionId?: string | null;
    assignmentDate?: Date;
    subjectId: string;
  },
): Promise<void> {
  if (scope.hasSchoolWideAccess || scope.accessMode === "BRANCH_STAFF") {
    return;
  }
  if (!scope.employeeId) {
    throw new LmsServiceError(
      "An active employee profile is required to manage teaching LMS content.",
      403,
      "TEACHER_NOT_ASSIGNED",
    );
  }
  const assignment = await tx.teacherAcademicAssignment.findFirst({
    where: {
      schoolId: scope.schoolId,
      employeeId: scope.employeeId,
      subjectId: input.subjectId,
      status: "ACTIVE",
      ...(input.branchId ? { branchId: input.branchId } : {}),
      ...(input.academicSessionId ? { academicSessionId: input.academicSessionId } : {}),
      ...(input.academicClassId ? { academicClassId: input.academicClassId } : {}),
      ...(input.assignmentDate
        ? {
            effectiveFrom: { lte: input.assignmentDate },
            AND: [{ OR: [{ effectiveTo: null }, { effectiveTo: { gte: input.assignmentDate } }] }],
          }
        : {}),
      ...(input.classSectionId
        ? { OR: [{ sectionId: input.classSectionId }, { sectionId: null }] }
        : { sectionId: null }),
    },
    select: { id: true },
  });
  if (!assignment) {
    throw new LmsServiceError(
      "Teachers may only author or grade LMS content for actively assigned classes and subjects.",
      403,
      "TEACHER_NOT_ASSIGNED",
    );
  }
}

export async function requireUnlockedLmsSession(
  tx: Prisma.TransactionClient,
  schoolId: string,
  academicSessionId: string,
): Promise<{ id: string; name: string }> {
  const session = await tx.academicSession.findFirst({
    where: { id: academicSessionId, schoolId },
    select: { id: true, name: true, status: true, isLocked: true },
  });
  if (!session) {
    throw new LmsServiceError(
      "Academic session not found for this school.",
      404,
      "SESSION_NOT_FOUND",
    );
  }
  if (session.isLocked || session.status === "ARCHIVED") {
    throw new LmsServiceError(
      `Academic session "${session.name}" is locked or archived and cannot be modified.`,
      409,
      "SESSION_LOCKED",
    );
  }
  return { id: session.id, name: session.name };
}

export async function recordLmsAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<LmsTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
  input: {
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, string | number | boolean | null | undefined>;
  },
): Promise<void> {
  const safeMeta: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(input.metadata ?? {})) {
    if (v === null || v === undefined) continue;
    safeMeta[k] = v;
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

export async function saveLmsPrivateFile(input: {
  tx: Prisma.TransactionClient;
  schoolId: string;
  branchId?: string | null;
  bucket: LmsPrivateBucket;
  originalName: string;
  mimeType: string;
  data: Buffer;
  categoryKind?: "VIDEO" | "AUDIO" | "OTHER";
}): Promise<{ fileAssetId: string; storageKey: string }> {
  const sig = inspectUploadedFileSignature(input.mimeType, input.data);
  if (!sig.valid) {
    throw new LmsServiceError(
      `Rejected unsupported or disguised file type (${input.mimeType}).`,
      400,
      "INVALID_FILE_TYPE",
    );
  }

  const usedAggregate = await input.tx.fileAsset.aggregate({
    where: { schoolId: input.schoolId, lifecycleStatus: "ACTIVE" },
    _sum: { sizeBytes: true },
  });
  const usedBytes = Number(usedAggregate._sum.sizeBytes ?? 0n);

  const policyCheck = evaluateLmsMediaUploadPolicy({
    sizeBytes: input.data.length,
    category: input.categoryKind ?? "OTHER",
    usedSchoolBytes: usedBytes,
    schoolQuotaBytes: 5 * 1024 * 1024 * 1024, // 5 GiB tenant safety ceiling
    dailyUploadedBytes: 0,
  });
  if (!policyCheck.allowed) {
    throw new LmsServiceError(
      policyCheck.reason ?? "Upload rejected by LMS storage policy.",
      413,
      "STORAGE_QUOTA_EXCEEDED",
    );
  }

  const root = getStorageRoot();
  const { storageKey, fileId } = createLmsPrivateStorageKey(input.schoolId, input.bucket);
  const absPath = resolveLmsPrivateStoragePath(root, input.schoolId, input.bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeFile(absPath, input.data);

  const asset = await input.tx.fileAsset.create({
    data: {
      id: fileId,
      schoolId: input.schoolId,
      branchId: input.branchId ?? null,
      storageKey,
      originalFilename: input.originalName.slice(0, 200),
      mimeType: input.mimeType,
      sizeBytes: BigInt(input.data.length),
      checksumSha256: createHash("sha256").update(input.data).digest("hex"),
      visibility: "PRIVATE",
      category: "LMS",
      lifecycleStatus: "ACTIVE",
    },
    select: { id: true, storageKey: true },
  });
  return { fileAssetId: asset.id, storageKey: asset.storageKey };
}

export async function readLmsPrivateRangeSlice(input: {
  schoolId: string;
  storageKey: string;
  rangeHeader?: string | null;
}): Promise<{
  chunk: Buffer;
  start: number;
  end: number;
  totalBytes: number;
  isPartial: boolean;
}> {
  const expectedPrefix = `private/schools/${input.schoolId}/lms/`;
  if (!input.storageKey.startsWith(expectedPrefix)) {
    throw new LmsServiceError("Forbidden storage path for school tenant.", 403, "FORBIDDEN");
  }
  const rest = input.storageKey.slice(expectedPrefix.length);
  const [bucket, ...parts] = rest.split("/");
  const fileId = parts.join("/");
  if (!bucket || !fileId) {
    throw new LmsServiceError("Invalid private LMS storage key.", 400, "INVALID_STORAGE_KEY");
  }
  const absPath = resolveLmsPrivateStoragePath(
    getStorageRoot(),
    input.schoolId,
    bucket as LmsPrivateBucket,
    fileId,
  );
  const fileInfo = await stat(absPath);
  const totalBytes = fileInfo.size;
  const parsedRange = parseHttpByteRange(input.rangeHeader, totalBytes);
  if ("unsatisfiable" in parsedRange) {
    throw new LmsServiceError(
      "Requested media byte range is not satisfiable.",
      416,
      "RANGE_NOT_SATISFIABLE",
    );
  }

  const handle = await open(absPath, "r");
  try {
    const buffer = Buffer.alloc(parsedRange.chunkLength);
    await handle.read(buffer, 0, parsedRange.chunkLength, parsedRange.start);
    return {
      chunk: buffer,
      start: parsedRange.start,
      end: parsedRange.end,
      totalBytes,
      isPartial: parsedRange.isPartial,
    };
  } finally {
    await handle.close();
  }
}

export async function invalidateLmsCaches(schoolId: string): Promise<void> {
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
      invalidateSchoolLmsCache(client, env, schoolId),
      invalidateSchoolDashboardCache(client, env, schoolId),
    ]);
  } catch {
    // Graceful no-op when Redis is offline
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}
