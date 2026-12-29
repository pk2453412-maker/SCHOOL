import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import Redis from "ioredis";
import { dirname } from "node:path";
import { invalidateSchoolDashboardCache } from "@arclivo/cache";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { withTenantTransaction } from "@arclivo/database/tenant";
import type { AttendancePolicyConfig } from "@arclivo/attendance/types";
import {
  createAttendancePrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolveAttendancePrivateStoragePath,
  type AttendancePrivateBucket,
} from "@arclivo/storage";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class AttendanceServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AttendanceServiceError";
  }
}

export function getCurrentSchoolDateIso(timeZone: string, now = new Date()): string {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    formatter = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "UTC",
    });
  }
  const parts = new Map(formatter.formatToParts(now).map((part) => [part.type, part.value]));
  return `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
}

export interface AttendanceTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  permissions: Set<string>;
  scopedPermissions: Set<string>;
  roleKeys: string[];
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  hasStaffSchoolOrBranchAccess: boolean;
  isTeacherAssigned: boolean;
  employeeId: string | null;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
  timezone: string;
  accessMode: "STAFF" | "SELF_STUDENT" | "LINKED_GUARDIAN";
  selfStudentId: string | null;
  verifiedGuardianStudentIds: string[];
}

export async function runAttendanceTransaction<T>(
  requiredPermission: string | string[],
  callback: (tx: Prisma.TransactionClient, scope: AttendanceTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
    requireFeatureKey?: "attendance" | "hr";
    forceGuardianStudentAccess?: boolean;
    allowGuardianStudentAccess?: boolean;
    allowSelfStudentAccess?: boolean;
    allowTeacherAssignedScope?: boolean;
    allowEmployeeSelfAccess?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new AttendanceServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const schoolId = actor.schoolId;
  const actorId = actor.userId;
  const actorMembershipId = actor.membershipId;
  const workspaceResult = await resolveSchoolWorkspaceContext({ actor });
  if (workspaceResult.status !== "READY" || workspaceResult.context.schoolId !== schoolId) {
    throw new AttendanceServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }
  const workspace = workspaceResult.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new AttendanceServiceError(
      "This school workspace is currently suspended.",
      403,
      "SCHOOL_SUSPENDED",
    );
  }

  const tenantContext = {
    schoolId,
    actorId,
    actorMembershipId,
  };

  return withTenantTransaction(getPrismaClient(), tenantContext, async (tx) => {
    const permList = Array.isArray(requiredPermission) ? requiredPermission : [requiredPermission];
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
    const scopedPermissions = new Set(
      (summary.scopedGrants ?? []).map((grant) => grant.permissionKey),
    );
    const summaryPermissions = new Set(summary.grants.map((grant) => grant.permissionKey));

    let allowed = false;
    if (!options?.forceGuardianStudentAccess) {
      for (const perm of permList) {
        const decision = await authorizeSchoolPermissionInTransaction(tx, {
          actor,
          permission: perm,
          branchId: options?.requestedBranchId ?? workspace.branchId ?? undefined,
        });
        if (decision.allowed) {
          allowed = true;
          break;
        }
      }
    }

    const hasStaffSchoolOrBranchAccess = allowed;
    const empLink = await tx.employeeAccountLink.findFirst({
      where: {
        schoolId,
        userId: actorId,
        membershipId: actorMembershipId,
        status: "ACTIVE",
      },
      select: { employeeId: true },
    });

    let isTeacherAssigned = false;
    if (!allowed && !options?.forceGuardianStudentAccess && options?.allowTeacherAssignedScope && empLink) {
      const hasScopedTeacherGrant = (summary.scopedGrants ?? []).some(
        (grant) =>
          permList.includes(grant.permissionKey) &&
          grant.scopes.some((s) => s === "ASSIGNED" || s === "CLASS" || s === "SUBJECT"),
      );
      if (hasScopedTeacherGrant || permList.some((p) => summaryPermissions.has(p))) {
        allowed = true;
        isTeacherAssigned = true;
      }
    }

    let isEmployeeSelfAccess = false;
    if (!allowed && !options?.forceGuardianStudentAccess && options?.allowEmployeeSelfAccess && empLink) {
      allowed = true;
      isEmployeeSelfAccess = true;
    }

    const permissions = new Set([
      ...workspace.permissions,
      ...summaryPermissions,
      ...(isTeacherAssigned ? Array.from(scopedPermissions) : []),
    ]);

    let verifiedGuardianStudentIds: string[] = [];
    let isLinkedGuardian = false;
    if (options?.forceGuardianStudentAccess || (!allowed && options?.allowGuardianStudentAccess)) {
      const guardianLink = await tx.guardianAccountLink.findFirst({
        where: {
          schoolId,
          userId: actorId,
          membershipId: actorMembershipId,
          status: "ACTIVE",
        },
        select: { guardianId: true },
      });
      if (guardianLink) {
        const relationships = await tx.studentGuardianRelationship.findMany({
          where: {
            schoolId,
            guardianId: guardianLink.guardianId,
            status: "ACTIVE",
            verifiedAt: { not: null },
            revokedAt: null,
            canAccessAttendance: true,
          },
          select: { studentId: true },
          take: 100,
        });
        verifiedGuardianStudentIds = relationships.map((relationship) => relationship.studentId);
      }
      if (verifiedGuardianStudentIds.length > 0) {
        allowed = true;
        isLinkedGuardian = true;
      }
    }

    let selfStudentId: string | null = null;
    if (!allowed && !options?.forceGuardianStudentAccess) {
      const studentLink = await tx.studentAccountLink.findFirst({
        where: {
          schoolId,
          userId: actorId,
          membershipId: actorMembershipId,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      selfStudentId = studentLink?.studentId ?? null;
      if (selfStudentId && !options?.allowSelfStudentAccess) {
        throw new AttendanceServiceError(
          "Self-service student accounts must use student attendance endpoints.",
          403,
          "FORBIDDEN",
        );
      }
      if (selfStudentId && options?.allowSelfStudentAccess) {
        allowed = true;
      }
    }

    if (!allowed) {
      throw new AttendanceServiceError(
        "You do not have permission to perform this attendance or leave action.",
        403,
        "FORBIDDEN",
      );
    }

    const matchingGrants = summary.grants.filter((grant) => permList.includes(grant.permissionKey));
    const hasStaffOrAssignedGrant =
      !isLinkedGuardian &&
      (hasStaffSchoolOrBranchAccess ||
        isTeacherAssigned ||
        isEmployeeSelfAccess ||
        matchingGrants.some((grant) => grant.scopes.some((s) => s !== "OWN" && s !== "LINKED")));

    const accessMode: AttendanceTransactionScope["accessMode"] = isLinkedGuardian
      ? "LINKED_GUARDIAN"
      : selfStudentId && !hasStaffOrAssignedGrant
        ? "SELF_STUDENT"
        : "STAFF";

    let authorizedBranchIds = [...workspace.authorizedBranchIds];
    if (empLink && (isTeacherAssigned || isEmployeeSelfAccess || options?.allowTeacherAssignedScope || options?.allowEmployeeSelfAccess)) {
      const [subjectBranches, classTeacherBranches, empRecord] = await Promise.all([
        tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId,
            employeeId: empLink.employeeId,
            status: "ACTIVE",
            ...(workspace.academicSessionId
              ? { academicSessionId: workspace.academicSessionId }
              : {}),
          },
          select: { branchId: true },
          distinct: ["branchId"],
          take: 200,
        }),
        tx.classTeacherAssignment.findMany({
          where: {
            schoolId,
            employeeId: empLink.employeeId,
            isActive: true,
            ...(workspace.academicSessionId
              ? { academicSessionId: workspace.academicSessionId }
              : {}),
          },
          select: { branchId: true },
          distinct: ["branchId"],
          take: 200,
        }),
        tx.employee.findFirst({
          where: { schoolId, id: empLink.employeeId },
          select: { currentBranchId: true },
        }),
      ]);
      authorizedBranchIds = Array.from(
        new Set([
          ...authorizedBranchIds,
          ...subjectBranches.map((b) => b.branchId),
          ...classTeacherBranches.map((b) => b.branchId),
          ...(empRecord?.currentBranchId ? [empRecord.currentBranchId] : []),
        ]),
      );
    }

    if (options?.requestedBranchId && accessMode === "STAFF") {
      const allowedBranch =
        workspace.hasSchoolWideAccess ||
        authorizedBranchIds.includes(options.requestedBranchId);
      if (!allowedBranch) {
        throw new AttendanceServiceError(
          "You are not authorized for the requested school branch.",
          403,
          "BRANCH_FORBIDDEN",
        );
      }
    }

    if (options?.requireFeatureKey) {
      const entitlements = await getSchoolFeatureEntitlements(tx, {
        schoolId,
        actorId,
        actorMembershipId,
      });
      const entitlement = entitlements.find((feature) => feature.key === options.requireFeatureKey);
      if (entitlement && !entitlement.enabled) {
        throw new AttendanceServiceError(
          `Active subscription does not include the ${options.requireFeatureKey} entitlement.`,
          403,
          "FEATURE_NOT_ENTITLED",
        );
      }
    }

    const scope: AttendanceTransactionScope = {
      actor,
      workspace,
      schoolId,
      actorId,
      actorMembershipId,
      permissions,
      scopedPermissions,
      roleKeys: workspace.roleKeys,
      authorizedBranchIds,
      hasSchoolWideAccess: workspace.hasSchoolWideAccess,
      hasStaffSchoolOrBranchAccess,
      isTeacherAssigned,
      employeeId: empLink?.employeeId ?? null,
      activeBranchId: options?.ignoreWorkspaceBranchCookie ? null : workspace.branchId,
      branchScopeMode: workspace.branchScopeMode,
      activeAcademicSessionId: workspace.academicSessionId,
      timezone: workspace.timezone,
      accessMode,
      selfStudentId,
      verifiedGuardianStudentIds,
    };

    return callback(tx, scope);
  });
}

export function assertAttendanceBranchAuthorized(
  scope: AttendanceTransactionScope,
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
    throw new AttendanceServiceError(
      "Branch access denied for this attendance record.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
}

export function getAllowedAttendanceBranchFilterList(
  scope: AttendanceTransactionScope,
  requestedBranchId?: string | null,
): string[] | null {
  if (requestedBranchId) {
    assertAttendanceBranchAuthorized(scope, requestedBranchId);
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

export async function requireUnlockedAcademicSessionForAttendance(
  tx: Prisma.TransactionClient,
  schoolId: string,
  academicSessionId: string,
): Promise<{ id: string; name: string; status: string; isLocked: boolean }> {
  const session = await tx.academicSession.findFirst({
    where: { schoolId, id: academicSessionId },
    select: { id: true, name: true, status: true, isLocked: true },
  });
  if (!session) {
    throw new AttendanceServiceError(
      "Academic session not found for this school.",
      404,
      "SESSION_NOT_FOUND",
    );
  }
  if (session.isLocked || session.status === "ARCHIVED") {
    throw new AttendanceServiceError(
      `Academic session "${session.name}" is locked/archived and cannot be mutated.`,
      409,
      "SESSION_LOCKED",
    );
  }
  return session;
}

export async function ensureAttendanceMonthUnlocked(
  tx: Prisma.TransactionClient,
  schoolId: string,
  branchId: string,
  attendanceDateIso: string,
): Promise<void> {
  const dateObj = new Date(`${attendanceDateIso}T00:00:00.000Z`);
  const locked = await tx.attendanceLockPeriod.findFirst({
    where: {
      schoolId,
      branchId,
      periodStart: { lte: dateObj },
      periodEnd: { gte: dateObj },
      status: { in: ["FINALIZED", "LOCKED"] },
    },
    select: { id: true, yearMonth: true, status: true },
  });
  if (locked) {
    throw new AttendanceServiceError(
      `Attendance period ${locked.yearMonth} is locked/finalized for this branch. Submit an authorized correction or reopen the period.`,
      409,
      "PERIOD_LOCKED",
      { lockPeriodId: locked.id, yearMonth: locked.yearMonth },
    );
  }
}

export async function resolveEffectiveAttendancePolicyInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  params: {
    audience: "STUDENT" | "EMPLOYEE";
    branchId?: string | null;
    academicSessionId?: string | null;
    onDate?: string;
  },
): Promise<AttendancePolicyConfig> {
  const onDate = new Date(
    `${params.onDate ?? new Date().toISOString().slice(0, 10)}T00:00:00.000Z`,
  );
  const resolve = await attendancePolicyResolverInTx(tx, schoolId, params.audience, onDate, onDate);
  return resolve(params, onDate);
}

// Read the applicable policy versions once, even when a month spans a rule change.
export async function attendancePolicyResolverInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  audience: "STUDENT" | "EMPLOYEE",
  start: Date,
  end: Date,
) {
  const versions = await tx.attendancePolicy.findMany({
    where: {
      schoolId,
      audience,
      isActive: true,
      effectiveFrom: { lte: end },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: start } }],
    },
    orderBy: [{ versionNumber: "desc" }, { createdAt: "desc" }],
  });
  return (
    params: { branchId?: string | null; academicSessionId?: string | null },
    date: Date,
  ): AttendancePolicyConfig => {
    const candidates = versions.filter(
      (v) => v.effectiveFrom <= date && (!v.effectiveTo || v.effectiveTo >= date),
    );

    // Prefer branch + session specific > branch > school-wide default
    const matched =
      candidates.find(
        (c) => c.branchId === params.branchId && c.academicSessionId === params.academicSessionId,
      ) ??
      candidates.find((c) => c.branchId === params.branchId && !c.academicSessionId) ??
      candidates.find((c) => !c.branchId && c.academicSessionId === params.academicSessionId) ??
      candidates.find((c) => !c.branchId && !c.academicSessionId);

    if (!matched) {
      return {
        id: null,
        name: "Default Policy",
        recordingMethod: "DAILY_ONLY",
        lateThresholdMinutes: 15,
        earlyDepartureThresholdMinutes: 15,
        minWorkingMinutes: 240,
        halfDayThresholdMinutes: 180,
        gracePeriodMinutes: 10,
        correctionWindowDays: 7,
        submissionDeadlineTime: "17:00",
        presentWeightForLateHundredths: 100,
        halfDayWeightHundredths: 50,
        countApprovedLeaveAsPresent: false,
        countExcusedAsPresent: true,
        lowAttendanceAlertPercent: 75,
        overtimeEligible: false,
      };
    }

    return {
      id: matched.id,
      name: matched.name,
      recordingMethod: matched.recordingMethod as AttendancePolicyConfig["recordingMethod"],
      lateThresholdMinutes: matched.lateThresholdMinutes,
      earlyDepartureThresholdMinutes: matched.earlyDepartureThresholdMinutes,
      minWorkingMinutes: matched.minWorkingMinutes,
      halfDayThresholdMinutes: matched.halfDayThresholdMinutes,
      gracePeriodMinutes: matched.gracePeriodMinutes,
      correctionWindowDays: matched.correctionWindowDays,
      submissionDeadlineTime: matched.submissionDeadlineTime,
      presentWeightForLateHundredths: matched.presentWeightForLateHundredths,
      halfDayWeightHundredths: matched.halfDayWeightHundredths,
      countApprovedLeaveAsPresent: matched.countApprovedLeaveAsPresent,
      countExcusedAsPresent: matched.countExcusedAsPresent,
      lowAttendanceAlertPercent: matched.lowAttendanceAlertPercent,
      overtimeEligible: matched.overtimeEligible,
    };
  };
}

export async function getHolidayDatesInRangeInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  params: {
    branchId?: string | null;
    academicSessionId?: string | null;
    startDate: string;
    endDate: string;
  },
): Promise<Set<string>> {
  const startDt = new Date(`${params.startDate}T00:00:00.000Z`);
  const endDt = new Date(`${params.endDate}T00:00:00.000Z`);

  const holidays = await tx.academicHoliday.findMany({
    where: {
      schoolId,
      startDate: { lte: endDt },
      endDate: { gte: startDt },
      isWorkingOverride: false,
      ...(params.branchId ? { OR: [{ branchId: null }, { branchId: params.branchId }] } : {}),
    },
    select: { startDate: true, endDate: true },
  });

  const out = new Set<string>();
  for (const h of holidays) {
    let cursorMs = Math.max(startDt.getTime(), h.startDate.getTime());
    const limitMs = Math.min(endDt.getTime(), h.endDate.getTime());
    let guard = 0;
    while (cursorMs <= limitMs && guard < 370) {
      out.add(new Date(cursorMs).toISOString().slice(0, 10));
      cursorMs += 24 * 60 * 60_000;
      guard += 1;
    }
  }
  return out;
}

export async function recordAttendanceAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<AttendanceTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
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
      if (
        v !== null &&
        v !== undefined &&
        !/(password|secret|token|credential|payment|student|staff)/i.test(k)
      ) {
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

export async function invalidateAttendanceWorkspaceCaches(schoolId: string): Promise<void> {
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
  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    connectTimeout: 800,
    maxRetriesPerRequest: 1,
  });
  try {
    await redis.connect();
    const scan = redis.scan.bind(redis) as unknown as (
      cursor: string,
      ...args: string[]
    ) => Promise<[string, string[]]>;
    const del = redis.del.bind(redis) as unknown as (...keys: string[]) => Promise<number>;
    const get = redis.get.bind(redis) as unknown as (key: string) => Promise<string | null>;
    const set = redis.set.bind(redis) as unknown as (
      key: string,
      value: string,
      mode: "EX",
      ttlSeconds: number,
    ) => Promise<"OK" | null>;
    await invalidateSchoolDashboardCache(
      {
        get,
        set,
        scan,
        del,
      },
      env,
      schoolId,
    );
  } catch {
    // Ignore Redis connectivity errors when offline
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}

export async function writeAttendancePrivateFile(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bucket: AttendancePrivateBucket,
  bytes: Uint8Array | Buffer,
): Promise<{ fileId: string; storageKey: string; absPath: string }> {
  const root = getStorageRoot();
  const { fileId, storageKey } = createAttendancePrivateStorageKey(schoolId, bucket);
  const absPath = resolveAttendancePrivateStoragePath(root, schoolId, bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeSchoolFiles(tx, schoolId, [{ path: absPath, bytes }], AttendanceServiceError);
  return { fileId, storageKey, absPath };
}
