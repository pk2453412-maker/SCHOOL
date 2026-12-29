import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createHash } from "node:crypto";
import Redis from "ioredis";
import {
  invalidateSchoolDashboardCache,
  invalidateSchoolExaminationsCache,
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
  createExaminationsPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolveExaminationsPrivateStoragePath,
  type ExaminationsPrivateBucket,
} from "@arclivo/storage";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class ExaminationsServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ExaminationsServiceError";
  }
}

export interface ExaminationsTransactionScope {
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

export async function getVerifiedGuardianAcademicStudentIds(
  tx: Prisma.TransactionClient,
  scope: ExaminationsTransactionScope,
) {
  const guardianLink = await tx.guardianAccountLink.findFirst({
    where: {
      schoolId: scope.schoolId,
      userId: scope.actorId,
      membershipId: scope.actorMembershipId,
      status: "ACTIVE",
    },
    select: { guardianId: true },
  });
  if (!guardianLink) {
    throw new ExaminationsServiceError(
      "No active guardian identity is linked to this membership.",
      403,
      "GUARDIAN_LINK_REQUIRED",
    );
  }
  const relationships = await tx.studentGuardianRelationship.findMany({
    where: {
      schoolId: scope.schoolId,
      guardianId: guardianLink.guardianId,
      status: "ACTIVE",
      verifiedAt: { not: null },
      canAccessAcademics: true,
    },
    select: { studentId: true },
  });
  return relationships.map((relationship) => relationship.studentId);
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

export async function runExaminationsTransaction<T>(
  requiredPermission: string | string[],
  callback: (tx: Prisma.TransactionClient, scope: ExaminationsTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
    requireFeatureKey?: "examinations";
    allowTeacherAssignedScope?: boolean;
    allowSelfStudentAccess?: boolean;
    allowLinkedGuardianAccess?: boolean;
    forceSelfStudentAccess?: boolean;
    forceTeacherAssignedScope?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new ExaminationsServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new ExaminationsServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }
  const workspace = resolved.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new ExaminationsServiceError(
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

    const employeeLink = await tx.employeeAccountLink.findFirst({
      where: {
        schoolId: actor.schoolId!,
        userId: actor.userId,
        membershipId: actor.membershipId!,
        status: "ACTIVE",
      },
      select: { employeeId: true },
    });

    let accessMode: ExaminationsTransactionScope["accessMode"] = hasSchoolWideAccess
      ? "SCHOOL_ADMIN"
      : "BRANCH_STAFF";
    let selfStudentId: string | null = null;
    let linkedStudentIds: string[] = [];

    // Teachers granted ASSIGNED scoped permissions
    if (!authorized && options?.allowTeacherAssignedScope && employeeLink) {
      const hasScopedTeacherGrant = permList.some(
        (p) => scopedPermissions.has(p) || permissions.has(p),
      );
      if (hasScopedTeacherGrant) {
        authorized = true;
        accessMode = "TEACHER_ASSIGNED";
      }
    }

    // Students accessing ONLY their own published results & report cards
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

    // Guardians accessing ONLY actively linked children with canAccessAcademics = true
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

    if (options?.forceSelfStudentAccess) {
      const hasRequestedPermission = authorized;
      authorized = false;
      selfStudentId = null;
      linkedStudentIds = [];
      accessMode = hasSchoolWideAccess ? "SCHOOL_ADMIN" : "BRANCH_STAFF";

      if (hasRequestedPermission) {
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
      throw new ExaminationsServiceError(
        "You do not have permission to access or modify this school examination resource.",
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
          throw new ExaminationsServiceError(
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
      where: {
        schoolId: actor.schoolId!,
        membershipId: actor.membershipId!,
        isActive: true,
      },
      select: { branchId: true },
    });
    const assignedBranches =
      (options?.forceTeacherAssignedScope || options?.allowTeacherAssignedScope) && employeeLink
        ? await tx.teacherAcademicAssignment.findMany({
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
          })
        : [];
    const authorizedBranchIds = Array.from(
      new Set([
        ...branchGrantIds,
        ...branchMemberships.map((m) => m.branchId),
        ...assignedBranches.map((assignment) => assignment.branchId),
      ]),
    );

    if (
      options?.requestedBranchId &&
      !hasSchoolWideAccess &&
      accessMode !== "SELF_STUDENT" &&
      accessMode !== "LINKED_GUARDIAN"
    ) {
      if (!authorizedBranchIds.includes(options.requestedBranchId)) {
        throw new ExaminationsServiceError(
          "You are not authorized for the requested school branch.",
          403,
          "BRANCH_FORBIDDEN",
        );
      }
    }

    const scope: ExaminationsTransactionScope = {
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

export function assertExaminationBranchAuthorized(
  scope: ExaminationsTransactionScope,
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
    throw new ExaminationsServiceError(
      "Branch access denied for this examination resource.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
}

export function assertExaminationStudentScope(
  scope: ExaminationsTransactionScope,
  studentId: string,
): void {
  if (scope.accessMode === "SELF_STUDENT" && scope.selfStudentId !== studentId) {
    throw new ExaminationsServiceError(
      "Students may access only their own examination records.",
      403,
      "FORBIDDEN",
    );
  }
  if (scope.accessMode === "LINKED_GUARDIAN" && !scope.linkedStudentIds.includes(studentId)) {
    throw new ExaminationsServiceError(
      "Guardians may access only their actively linked children's academic examination records.",
      403,
      "FORBIDDEN",
    );
  }
}

export async function assertTeacherAssignedToExamSubject(
  tx: Prisma.TransactionClient,
  scope: ExaminationsTransactionScope,
  input: {
    branchId: string;
    academicSessionId: string;
    academicClassId: string;
    examinationStartDate: Date;
    examinationEndDate: Date;
    classSectionId?: string | null;
    teachingGroupId?: string | null;
    subjectId: string;
  },
): Promise<void> {
  if (
    scope.accessMode !== "TEACHER_ASSIGNED" &&
    (scope.hasSchoolWideAccess ||
      scope.permissions.has("school.exams.marks.approve") ||
      scope.permissions.has("school.exams.marks.review") ||
      scope.accessMode === "BRANCH_STAFF")
  ) {
    return;
  }

  if (!scope.employeeId) {
    throw new ExaminationsServiceError(
      "No active employee profile is linked to this account for subject marks entry.",
      403,
      "TEACHER_NOT_ASSIGNED",
    );
  }

  const assignment = await tx.teacherAcademicAssignment.findFirst({
    where: {
      schoolId: scope.schoolId,
      branchId: input.branchId,
      academicSessionId: input.academicSessionId,
      employeeId: scope.employeeId,
      academicClassId: input.academicClassId,
      subjectId: input.subjectId,
      status: "ACTIVE",
      effectiveFrom: { lte: input.examinationStartDate },
      AND: [
        { OR: [{ effectiveTo: null }, { effectiveTo: { gte: input.examinationEndDate } }] },
        input.classSectionId
          ? { OR: [{ sectionId: input.classSectionId }, { sectionId: null }] }
          : { sectionId: null },
        input.teachingGroupId
          ? { OR: [{ teachingGroupId: input.teachingGroupId }, { teachingGroupId: null }] }
          : { teachingGroupId: null },
      ],
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new ExaminationsServiceError(
      "Teachers can only enter or submit marks for subjects and classes actively assigned to them.",
      403,
      "TEACHER_NOT_ASSIGNED",
    );
  }
}

export async function requireUnlockedExaminationSession(
  tx: Prisma.TransactionClient,
  schoolId: string,
  academicSessionId: string,
): Promise<{ id: string; name: string; status: string; isLocked: boolean }> {
  const session = await tx.academicSession.findFirst({
    where: { id: academicSessionId, schoolId },
    select: { id: true, name: true, status: true, isLocked: true },
  });
  if (!session) {
    throw new ExaminationsServiceError(
      "Academic session not found for this school.",
      404,
      "SESSION_NOT_FOUND",
    );
  }
  if (session.isLocked || session.status === "ARCHIVED") {
    throw new ExaminationsServiceError(
      `Academic session "${session.name}" is locked/archived and cannot be mutated.`,
      409,
      "SESSION_LOCKED",
    );
  }
  return session;
}

export async function recordExaminationAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<ExaminationsTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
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

export async function nextExaminationSequenceNumber(
  tx: Prisma.TransactionClient,
  schoolId: string,
  seriesKey: string,
  prefix: string,
  padding = 6,
): Promise<string> {
  return nextTenantNumber(tx, { schoolId }, { seriesKey, prefix, padding });
}

export async function saveExaminationsPrivateFile(input: {
  tx: Prisma.TransactionClient;
  schoolId: string;
  branchId?: string | null;
  bucket: ExaminationsPrivateBucket;
  originalName: string;
  mimeType: string;
  data: Buffer;
}): Promise<{ fileAssetId: string; storageKey: string }> {
  const root = getStorageRoot();
  const { storageKey, fileId } = createExaminationsPrivateStorageKey(input.schoolId, input.bucket);
  const absPath = resolveExaminationsPrivateStoragePath(root, input.schoolId, input.bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeSchoolFiles(input.tx, input.schoolId, [{ path: absPath, bytes: input.data }], ExaminationsServiceError);

  const asset = await input.tx.fileAsset.create({
    data: {
      id: fileId,
      schoolId: input.schoolId,
      branchId: input.branchId ?? null,
      storageKey,
      originalFilename: input.originalName,
      mimeType: input.mimeType,
      sizeBytes: BigInt(input.data.length),
      checksumSha256: createHash("sha256").update(input.data).digest("hex"),
      visibility: "PRIVATE",
      category: "EXAMINATIONS",
      lifecycleStatus: "ACTIVE",
    },
    select: { id: true, storageKey: true },
  });
  return { fileAssetId: asset.id, storageKey: asset.storageKey };
}

export async function readExaminationsPrivateFileByStorageKey(
  schoolId: string,
  storageKey: string,
): Promise<Buffer> {
  const expectedPrefix = `schools/${schoolId}/private/examinations/`;
  if (!storageKey.startsWith(expectedPrefix)) {
    throw new ExaminationsServiceError(
      "Forbidden storage path for school tenant.",
      403,
      "FORBIDDEN",
    );
  }
  const rest = storageKey.slice(expectedPrefix.length);
  const [bucket, ...parts] = rest.split("/");
  const fileId = parts.join("/");
  const validBuckets = new Set<ExaminationsPrivateBucket>([
    "admit-cards",
    "report-cards",
    "seating-plans",
    "exports",
    "imports",
    "corrections",
  ]);
  if (!bucket || !validBuckets.has(bucket as ExaminationsPrivateBucket) || !fileId) {
    throw new ExaminationsServiceError(
      "Invalid private examination storage key.",
      400,
      "INVALID_STORAGE_KEY",
    );
  }
  const absPath = resolveExaminationsPrivateStoragePath(
    getStorageRoot(),
    schoolId,
    bucket as ExaminationsPrivateBucket,
    fileId,
  );
  return readFile(absPath);
}

export async function invalidateExaminationCaches(schoolId: string): Promise<void> {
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
      invalidateSchoolExaminationsCache(client, env, schoolId),
      invalidateSchoolDashboardCache(client, env, schoolId),
    ]);
  } catch {
    // Graceful no-op when Redis is offline
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}

export function getExaminationQrSigningSecret(): string {
  const configured =
    process.env.EXAM_QR_SIGNING_SECRET ?? process.env.AUTH_SESSION_SECRET;
  if (configured && configured.trim().length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new ExaminationsServiceError(
      "EXAM_QR_SIGNING_SECRET or AUTH_SESSION_SECRET must be configured in production.",
      500,
      "MISSING_QR_SIGNING_SECRET",
    );
  }
  return "arclivo-dev-exam-qr-secret";
}
