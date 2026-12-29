import "server-only";
import { createHash, randomUUID } from "node:crypto";
import {
  calculateStudentAttendancePercentage,
  createSignedQrChallenge,
  isStudentEnrolledOnDate,
  parseCsvTable,
  parseXlsxBuffer,
  reconcileDailyAndPeriodAttendance,
  verifySignedQrChallenge,
} from "@arclivo/attendance";
import {
  createAttendancePolicySchema,
  createQrAttendanceSessionSchema,
  markStudentDailyAttendanceBatchSchema,
  markStudentPeriodAttendanceBatchSchema,
  verifyQrAttendanceScanSchema,
} from "@arclivo/attendance/schemas";
import type { StudentAttendanceStatus } from "@arclivo/attendance/types";
import type { Prisma } from "@arclivo/database/client";
import { enqueueCommunicationOutboxEventInTx } from "@/server/communication/outbox-writer";
import {
  AttendanceServiceError,
  assertAttendanceBranchAuthorized,
  ensureAttendanceMonthUnlocked,
  getAllowedAttendanceBranchFilterList,
  getHolidayDatesInRangeInTx,
  invalidateAttendanceWorkspaceCaches,
  recordAttendanceAudit,
  requireUnlockedAcademicSessionForAttendance,
  resolveEffectiveAttendancePolicyInTx,
  runAttendanceTransaction,
} from "./attendance-auth";

function compareRollNumbersNatural(a: string | null | undefined, b: string | null | undefined): number {
  const ra = a?.trim() ?? "";
  const rb = b?.trim() ?? "";
  if (ra && !rb) return -1;
  if (!ra && rb) return 1;
  if (!ra && !rb) return 0;
  return ra.localeCompare(rb, undefined, { numeric: true, sensitivity: "base" });
}

function versionsMatch(
  serverUpdatedAt: Date,
  expectedVersion?: number,
  expectedRevisionToken?: string,
): boolean {
  if (expectedRevisionToken) {
    return expectedRevisionToken === serverUpdatedAt.toISOString();
  }
  if (expectedVersion !== undefined) {
    const serverMs = serverUpdatedAt.getTime();
    if (expectedVersion === serverMs) return true;
    if (expectedVersion > 0 && expectedVersion < 10_000_000_000) {
      return Math.floor(serverMs / 1000) === expectedVersion;
    }
    return false;
  }
  return true;
}

async function assertClassTeacherOrAuthorizedMarkerInTx(
  tx: Prisma.TransactionClient,
  scope: {
    schoolId: string;
    actorId: string;
    actorMembershipId: string;
    permissions: Set<string>;
    hasSchoolWideAccess: boolean;
  },
  params: {
    branchId: string;
    academicClassId: string;
    academicSessionId: string;
    attendanceDate: string;
    sectionId?: string | null;
    timetableEntryId?: string | null;
  },
) {
  const attendanceDate = new Date(`${params.attendanceDate}T00:00:00.000Z`);
  const academicClass = await tx.academicClass.findFirst({
    where: {
      schoolId: scope.schoolId,
      id: params.academicClassId,
      branchId: params.branchId,
      academicSessionId: params.academicSessionId,
    },
    select: { id: true },
  });
  if (!academicClass) {
    throw new AttendanceServiceError("Academic class not found.", 404, "CLASS_NOT_FOUND");
  }

  const section = params.sectionId
    ? await tx.classSection.findFirst({
        where: {
          schoolId: scope.schoolId,
          id: params.sectionId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
          academicClassId: params.academicClassId,
        },
        select: { classTeacherEmployeeId: true, assistantClassTeacherEmployeeId: true },
      })
    : null;
  if (params.sectionId && !section) {
    throw new AttendanceServiceError("Class section not found.", 404, "SECTION_NOT_FOUND");
  }

  if (
    scope.hasSchoolWideAccess ||
    scope.permissions.has("attendance.manage_policies") ||
    scope.permissions.has("attendance.finalize") ||
    scope.permissions.has("attendance.approve")
  ) {
    return;
  }

  // Scoped class/subject marking is valid only for the employee identity linked to this membership.
  const empLink = await tx.employeeAccountLink.findFirst({
    where: {
      schoolId: scope.schoolId,
      userId: scope.actorId,
      membershipId: scope.actorMembershipId,
      status: "ACTIVE",
    },
    select: { employeeId: true },
  });
  if (!empLink) {
    throw new AttendanceServiceError(
      "An active employee identity link is required for assigned-class attendance access.",
      403,
      "EMPLOYEE_IDENTITY_REQUIRED",
    );
  }

  if (params.timetableEntryId) {
    const [entry, substitute] = await Promise.all([
      tx.timetableEntry.findFirst({
        where: {
          schoolId: scope.schoolId,
          id: params.timetableEntryId,
          academicSessionId: params.academicSessionId,
          branchId: params.branchId,
          effectiveFrom: { lte: attendanceDate },
          effectiveTo: { gte: attendanceDate },
        },
        select: {
          academicClassId: true,
          sectionId: true,
          primaryTeacherEmployeeId: true,
          coTeacherEmployeeIds: true,
        },
      }),
      tx.substituteTeacherAssignment.findFirst({
        where: {
          schoolId: scope.schoolId,
          baseEntryId: params.timetableEntryId,
          substituteTeacherEmployeeId: empLink.employeeId,
          substituteDate: attendanceDate,
          status: { in: ["ASSIGNED", "CONFIRMED"] },
        },
        select: { id: true },
      }),
    ]);
    if (substitute) {
      return;
    }
    if (entry) {
      const coIds = Array.isArray(entry.coTeacherEmployeeIds)
        ? (entry.coTeacherEmployeeIds as string[])
        : [];
      if (
        entry.academicClassId === params.academicClassId &&
        entry.sectionId === (params.sectionId ?? null) &&
        (entry.primaryTeacherEmployeeId === empLink.employeeId ||
          coIds.includes(empLink.employeeId))
      ) {
        return;
      }
    }
  }

  if (
    section &&
    (section.classTeacherEmployeeId === empLink.employeeId ||
      section.assistantClassTeacherEmployeeId === empLink.employeeId)
  ) {
    return;
  }

  if (params.sectionId) {
    const classTeacherAssign = await tx.classTeacherAssignment.findFirst({
      where: {
        schoolId: scope.schoolId,
        employeeId: empLink.employeeId,
        sectionId: params.sectionId,
        academicSessionId: params.academicSessionId,
        isActive: true,
        effectiveFrom: { lte: attendanceDate },
        AND: [{ OR: [{ effectiveTo: null }, { effectiveTo: { gte: attendanceDate } }] }],
      },
      select: { id: true },
    });
    if (classTeacherAssign) {
      return;
    }
  }

  const assignment = await tx.teacherAcademicAssignment.findFirst({
    where: {
      schoolId: scope.schoolId,
      employeeId: empLink.employeeId,
      academicClassId: params.academicClassId,
      academicSessionId: params.academicSessionId,
      ...(params.sectionId ? { sectionId: params.sectionId } : {}),
      status: "ACTIVE",
      effectiveFrom: { lte: attendanceDate },
      AND: [{ OR: [{ effectiveTo: null }, { effectiveTo: { gte: attendanceDate } }] }],
    },
    select: { id: true },
  });
  if (!assignment) {
    throw new AttendanceServiceError(
      "You are only authorized to mark attendance for your assigned classes, sections, or timetable periods.",
      403,
      "TEACHER_CLASS_FORBIDDEN",
    );
  }
}

export async function listAttendancePolicies(input?: {
  audience?: "STUDENT" | "EMPLOYEE";
  branchId?: string | null;
}) {
  return runAttendanceTransaction(
    ["attendance.view", "attendance.manage_policies"],
    async (tx, scope) => {
      const allowedBranches = getAllowedAttendanceBranchFilterList(scope, input?.branchId);
      return tx.attendancePolicy.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(input?.audience ? { audience: input.audience } : {}),
          ...(allowedBranches
            ? { OR: [{ branchId: null }, { branchId: { in: allowedBranches } }] }
            : {}),
        },
        orderBy: [{ audience: "asc" }, { versionNumber: "desc" }, { createdAt: "desc" }],
      });
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: input?.branchId },
  );
}

export async function createAttendancePolicy(rawInput: unknown) {
  const input = createAttendancePolicySchema.parse(rawInput);
  const created = await runAttendanceTransaction(
    "attendance.manage_policies",
    async (tx, scope) => {
      if (input.branchId) {
        assertAttendanceBranchAuthorized(scope, input.branchId);
      }

      const latest = await tx.attendancePolicy.findFirst({
        where: {
          schoolId: scope.schoolId,
          audience: input.audience,
          targetScope: input.targetScope,
          branchId: input.branchId ?? null,
          academicSessionId: input.academicSessionId ?? null,
        },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      });

      const policy = await tx.attendancePolicy.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId ?? null,
          academicSessionId: input.academicSessionId ?? null,
          gradeLevelId: input.gradeLevelId ?? null,
          departmentId: input.departmentId ?? null,
          workShiftId: input.workShiftId ?? null,
          targetScope: input.targetScope,
          audience: input.audience,
          name: input.name,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          recordingMethod: input.recordingMethod,
          lateThresholdMinutes: input.lateThresholdMinutes,
          earlyDepartureThresholdMinutes: input.earlyDepartureThresholdMinutes,
          minWorkingMinutes: input.minWorkingMinutes,
          halfDayThresholdMinutes: input.halfDayThresholdMinutes,
          gracePeriodMinutes: input.gracePeriodMinutes,
          correctionWindowDays: input.correctionWindowDays,
          submissionDeadlineTime: input.submissionDeadlineTime,
          presentWeightForLateHundredths: input.presentWeightForLateHundredths,
          halfDayWeightHundredths: input.halfDayWeightHundredths,
          countApprovedLeaveAsPresent: input.countApprovedLeaveAsPresent,
          countExcusedAsPresent: input.countExcusedAsPresent,
          lowAttendanceAlertPercent: input.lowAttendanceAlertPercent,
          overtimeEligible: input.overtimeEligible,
          effectiveFrom: input.effectiveFrom
            ? new Date(`${input.effectiveFrom}T00:00:00.000Z`)
            : new Date(),
          effectiveTo: input.effectiveTo ? new Date(`${input.effectiveTo}T00:00:00.000Z`) : null,
          isActive: true,
          createdByUserId: scope.actorId,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "ATTENDANCE_POLICY_CREATED",
        entityType: "attendance_policy",
        entityId: policy.id,
        metadata: {
          audience: policy.audience,
          versionNumber: policy.versionNumber,
          recordingMethod: policy.recordingMethod,
        },
      });
      return policy;
    },
    { requestedBranchId: input.branchId },
  );
  await invalidateAttendanceWorkspaceCaches(created.schoolId);
  return created;
}

export async function getStudentDailyRegister(params: {
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  sectionId?: string | null;
  attendanceDate: string;
}) {
  return runAttendanceTransaction(
    ["attendance.view", "attendance.mark"],
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, params.branchId);
      const cls = await tx.academicClass.findFirst({
        where: {
          schoolId: scope.schoolId,
          id: params.academicClassId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
        },
        select: { id: true, code: true, name: true },
      });
      if (!cls) {
        throw new AttendanceServiceError("Academic class not found.", 404, "CLASS_NOT_FOUND");
      }

      const section = params.sectionId
        ? await tx.classSection.findFirst({
            where: {
              schoolId: scope.schoolId,
              id: params.sectionId,
              branchId: params.branchId,
              academicSessionId: params.academicSessionId,
              academicClassId: params.academicClassId,
            },
            select: { id: true, code: true, name: true },
          })
        : null;
      if (params.sectionId && !section) {
        throw new AttendanceServiceError("Class section not found.", 404, "SECTION_NOT_FOUND");
      }
      await assertClassTeacherOrAuthorizedMarkerInTx(tx, scope, {
        branchId: params.branchId,
        academicClassId: params.academicClassId,
        academicSessionId: params.academicSessionId,
        attendanceDate: params.attendanceDate,
        sectionId: params.sectionId,
      });

      const targetDt = new Date(`${params.attendanceDate}T00:00:00.000Z`);
      if (
        Number.isNaN(targetDt.getTime()) ||
        targetDt.toISOString().slice(0, 10) !== params.attendanceDate
      ) {
        throw new AttendanceServiceError("Invalid attendance date.", 400, "INVALID_DATE");
      }
      const holidaySet = await getHolidayDatesInRangeInTx(tx, scope.schoolId, {
        branchId: params.branchId,
        academicSessionId: params.academicSessionId,
        startDate: params.attendanceDate,
        endDate: params.attendanceDate,
      });

      const policy = await resolveEffectiveAttendancePolicyInTx(tx, scope.schoolId, {
        audience: "STUDENT",
        branchId: params.branchId,
        academicSessionId: params.academicSessionId,
        onDate: params.attendanceDate,
      });

      const enrollments = await tx.studentEnrollment.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
          status: { not: "CANCELLED" },
          className: { in: [cls.name, cls.code] },
          ...(section ? { sectionName: { in: [section.name, section.code] } } : {}),
        },
        include: {
          student: {
            select: {
              id: true,
              admissionNumber: true,
              preferredDisplayName: true,
              status: true,
            },
          },
        },
        orderBy: [{ rollNumber: "asc" }, { createdAt: "asc" }],
      });

      const eligibleByStudent = new Map<string, (typeof enrollments)[number]>();
      for (const e of enrollments) {
        if (
          !isStudentEnrolledOnDate({
            enrollmentDate: e.enrollmentDate.toISOString().slice(0, 10),
            completionDate: e.completionDate ? e.completionDate.toISOString().slice(0, 10) : null,
            targetDate: params.attendanceDate,
            studentStatus: e.student.status,
          })
        ) {
          continue;
        }
        const existing = eligibleByStudent.get(e.studentId);
        if (!existing || (e.status === "ACTIVE" && existing.status !== "ACTIVE")) {
          eligibleByStudent.set(e.studentId, e);
        }
      }
      const eligibleEnrollments = [...eligibleByStudent.values()].sort((a, b) => {
        const rollCmp = compareRollNumbersNatural(a.rollNumber, b.rollNumber);
        if (rollCmp !== 0) return rollCmp;
        const nameCmp = a.student.preferredDisplayName.localeCompare(
          b.student.preferredDisplayName,
          undefined,
          { sensitivity: "base" },
        );
        if (nameCmp !== 0) return nameCmp;
        return a.student.admissionNumber.localeCompare(b.student.admissionNumber);
      });

      const session = await tx.studentAttendanceSession.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
          academicClassId: params.academicClassId,
          sectionId: params.sectionId ?? null,
          attendanceDate: targetDt,
          recordingMode: "DAILY",
        },
      });

      const existingRows = session
        ? await tx.studentDailyAttendance.findMany({
            where: { schoolId: scope.schoolId, sessionId: session.id },
          })
        : [];
      const rowMap = new Map(existingRows.map((r) => [r.studentId, r]));

      const studentIds = eligibleEnrollments.map((e) => e.studentId);
      const approvedLeaves = studentIds.length
        ? await tx.leaveApplication.findMany({
            where: {
              schoolId: scope.schoolId,
              applicantKind: "STUDENT",
              studentId: { in: studentIds },
              status: "APPROVED",
              startDate: { lte: targetDt },
              endDate: { gte: targetDt },
            },
            select: { studentId: true, leaveType: { select: { name: true } } },
          })
        : [];
      const leaveMap = new Map(approvedLeaves.map((l) => [l.studentId!, l.leaveType.name]));

      const historyRecords = studentIds.length
        ? await tx.studentDailyAttendance.findMany({
            where: {
              schoolId: scope.schoolId,
              academicSessionId: params.academicSessionId,
              studentId: { in: studentIds },
              attendanceDate: { lte: targetDt },
            },
            select: { studentId: true, attendanceDate: true, status: true },
          })
        : [];
      const historyByStudent = new Map<
        string,
        Array<{ attendanceDate: string; status: StudentAttendanceStatus }>
      >();
      for (const h of historyRecords) {
        const list = historyByStudent.get(h.studentId) ?? [];
        list.push({
          attendanceDate: h.attendanceDate.toISOString().slice(0, 10),
          status: h.status as StudentAttendanceStatus,
        });
        historyByStudent.set(h.studentId, list);
      }

      const roster = eligibleEnrollments.map((e) => {
        const existing = rowMap.get(e.studentId);
        const approvedLeaveName = leaveMap.get(e.studentId) ?? null;
        const suggestedStatus: StudentAttendanceStatus = existing
          ? (existing.status as StudentAttendanceStatus)
          : holidaySet.has(params.attendanceDate)
            ? "NOT_REQUIRED"
            : approvedLeaveName
              ? "APPROVED_LEAVE"
              : "NOT_MARKED";

        const hasLeaveConflict = Boolean(
          approvedLeaveName &&
            existing &&
            ["PRESENT", "ABSENT", "LATE", "HALF_DAY", "EXCUSED_ABSENCE"].includes(existing.status),
        );

        return {
          recordId: existing?.id ?? null,
          studentId: e.studentId,
          studentEnrollmentId: e.id,
          admissionNumber: e.student.admissionNumber,
          studentName: e.student.preferredDisplayName,
          rollNumber: e.rollNumber ?? null,
          status: suggestedStatus,
          isLate: existing?.isLate ?? false,
          lateMinutes: existing?.lateMinutes ?? 0,
          remarks:
            existing?.remarks ??
            (approvedLeaveName ? `Approved Leave: ${approvedLeaveName}` : null),
          hasApprovedLeave: Boolean(approvedLeaveName),
          leaveTypeName: approvedLeaveName,
          hasLeaveConflict,
          percentageSummary: calculateStudentAttendancePercentage(
            historyByStudent.get(e.studentId) ?? [],
            policy,
          ),
        };
      });

      const unmarkedCount = roster.filter((r) => r.status === "NOT_MARKED").length;
      const presentCount = roster.filter((r) => r.status === "PRESENT").length;
      const absentCount = roster.filter((r) => r.status === "ABSENT").length;
      const lateCount = roster.filter((r) => r.status === "LATE").length;
      const halfDayCount = roster.filter((r) => r.status === "HALF_DAY").length;
      const approvedLeaveCount = roster.filter((r) => r.status === "APPROVED_LEAVE").length;
      const excusedAbsenceCount = roster.filter((r) => r.status === "EXCUSED_ABSENCE").length;
      const notRequiredCount = roster.filter((r) => r.status === "NOT_REQUIRED").length;

      return {
        isHoliday: holidaySet.has(params.attendanceDate),
        policy,
        session: session
          ? {
              id: session.id,
              submissionState: session.submissionState,
              submittedAt: session.submittedAt,
              finalizedAt: session.finalizedAt,
              updatedAt: session.updatedAt,
              version: session.updatedAt.getTime(),
              revisionToken: session.updatedAt.toISOString(),
            }
          : null,
        summary: {
          totalEligible: roster.length,
          markedCount: roster.length - unmarkedCount,
          unmarkedCount,
          presentCount,
          absentCount,
          lateCount,
          halfDayCount,
          approvedLeaveCount,
          excusedAbsenceCount,
          notRequiredCount,
        },
        roster,
      };
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: params.branchId, allowTeacherAssignedScope: true },
  );
}

async function queueAbsenceAlertsInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  branchId: string,
  attendanceDateIso: string,
  records: Array<{ studentId: string; status: StudentAttendanceStatus }>,
): Promise<number> {
  let queued = 0;
  const alertDate = new Date(`${attendanceDateIso}T00:00:00.000Z`);
  for (const r of records) {
    if (r.status !== "ABSENT" && r.status !== "LATE") {
      continue;
    }
    const dedupeKey = `att-alert:${schoolId}:${r.studentId}:${attendanceDateIso}:${r.status}`;
    const existing = await tx.studentAttendanceAlert.findFirst({
      where: { schoolId, dedupeKey },
      select: { id: true },
    });
    if (existing) continue;

    await tx.studentAttendanceAlert.create({
      data: {
        schoolId,
        branchId,
        studentId: r.studentId,
        alertDate,
        alertType: r.status === "ABSENT" ? "CONFIRMED_ABSENCE" : "LATE_ARRIVAL",
        channel: "IN_APP",
        dedupeKey,
        status: "QUEUED",
      },
    });
    queued += 1;
  }
  return queued;
}

export async function markStudentDailyAttendanceBatch(rawInput: unknown) {
  const input = markStudentDailyAttendanceBatchSchema.parse(rawInput);
  const result = await runAttendanceTransaction(
    ["attendance.mark", "attendance.submit"],
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionForAttendance(
        tx,
        scope.schoolId,
        input.academicSessionId,
      );
      await ensureAttendanceMonthUnlocked(tx, scope.schoolId, input.branchId, input.attendanceDate);
      await assertClassTeacherOrAuthorizedMarkerInTx(tx, scope, {
        branchId: input.branchId,
        academicClassId: input.academicClassId,
        academicSessionId: input.academicSessionId,
        attendanceDate: input.attendanceDate,
        sectionId: input.sectionId,
      });

      if (input.submitImmediately && !scope.permissions.has("attendance.submit")) {
        throw new AttendanceServiceError(
          "Missing permission to submit daily attendance.",
          403,
          "FORBIDDEN",
        );
      }

      const seenStudents = new Set<string>();
      const seenEnrollments = new Set<string>();
      for (const rec of input.records) {
        if (seenStudents.has(rec.studentId) || seenEnrollments.has(rec.studentEnrollmentId)) {
          throw new AttendanceServiceError(
            "Duplicate student entries are not allowed in an attendance batch.",
            400,
            "DUPLICATE_STUDENT",
          );
        }
        seenStudents.add(rec.studentId);
        seenEnrollments.add(rec.studentEnrollmentId);
      }

      const dateObj = new Date(`${input.attendanceDate}T00:00:00.000Z`);
      if (
        Number.isNaN(dateObj.getTime()) ||
        dateObj.toISOString().slice(0, 10) !== input.attendanceDate
      ) {
        throw new AttendanceServiceError("Invalid attendance date.", 400, "INVALID_DATE");
      }

      const cls = await tx.academicClass.findFirst({
        where: {
          schoolId: scope.schoolId,
          id: input.academicClassId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
        },
        select: { id: true, name: true, code: true },
      });
      if (!cls) {
        throw new AttendanceServiceError("Academic class not found.", 404, "CLASS_NOT_FOUND");
      }
      const section = input.sectionId
        ? await tx.classSection.findFirst({
            where: {
              schoolId: scope.schoolId,
              id: input.sectionId,
              branchId: input.branchId,
              academicSessionId: input.academicSessionId,
              academicClassId: input.academicClassId,
            },
            select: { id: true, name: true, code: true },
          })
        : null;
      if (input.sectionId && !section) {
        throw new AttendanceServiceError("Class section not found.", 404, "SECTION_NOT_FOUND");
      }

      const policy = await resolveEffectiveAttendancePolicyInTx(tx, scope.schoolId, {
        audience: "STUDENT",
        branchId: input.branchId,
        academicSessionId: input.academicSessionId,
        onDate: input.attendanceDate,
      });

      let session = await tx.studentAttendanceSession.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          academicClassId: input.academicClassId,
          sectionId: input.sectionId ?? null,
          attendanceDate: dateObj,
          recordingMode: "DAILY",
        },
      });

      if (
        session &&
        (session.submissionState === "FINALIZED" || session.submissionState === "LOCKED")
      ) {
        throw new AttendanceServiceError(
          "Attendance register is finalized/locked. Reopen or submit an approved correction request.",
          409,
          "SESSION_FINALIZED",
          {
            serverVersion: session.updatedAt.getTime(),
            serverRevisionToken: session.updatedAt.toISOString(),
            submissionState: session.submissionState,
          },
        );
      }

      if (session && session.submissionState === "SUBMITTED") {
        throw new AttendanceServiceError(
          "Attendance register is already submitted. Reopen it or file an attendance correction request.",
          409,
          "SESSION_ALREADY_SUBMITTED",
          {
            serverVersion: session.updatedAt.getTime(),
            serverRevisionToken: session.updatedAt.toISOString(),
            submissionState: session.submissionState,
          },
        );
      }

      const hasExpectedVersionCheck =
        input.expectedVersion !== undefined || input.expectedRevisionToken !== undefined;
      if (hasExpectedVersionCheck) {
        if (!session) {
          if ((input.expectedVersion ?? 0) > 0 || Boolean(input.expectedRevisionToken)) {
            throw new AttendanceServiceError(
              "Attendance register state changed before your save completed. Reload register.",
              409,
              "VERSION_CONFLICT",
              { serverVersion: 0, serverRevisionToken: null, submissionState: null },
            );
          }
        } else if (
          !versionsMatch(session.updatedAt, input.expectedVersion, input.expectedRevisionToken)
        ) {
          throw new AttendanceServiceError(
            "Attendance register was modified by another user or device. Review latest changes before saving.",
            409,
            "VERSION_CONFLICT",
            {
              serverVersion: session.updatedAt.getTime(),
              serverRevisionToken: session.updatedAt.toISOString(),
              submissionState: session.submissionState,
            },
          );
        }
      }

      const studentIds = input.records.map((r) => r.studentId);
      const validEnrollments = await tx.studentEnrollment.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          status: { not: "CANCELLED" },
          id: { in: input.records.map((r) => r.studentEnrollmentId) },
          studentId: { in: studentIds },
        },
        include: { student: { select: { status: true } } },
      });
      const enrollmentMap = new Map(validEnrollments.map((e) => [e.id, e]));

      for (const rec of input.records) {
        const enr = enrollmentMap.get(rec.studentEnrollmentId);
        const matchesClass = enr ? [cls.name, cls.code].includes(enr.className) : false;
        const matchesSection =
          !section || (enr?.sectionName ? [section.name, section.code].includes(enr.sectionName) : false);
        if (!enr || enr.studentId !== rec.studentId || !matchesClass || !matchesSection) {
          throw new AttendanceServiceError(
            "Invalid student enrollment reference for this class/section in attendance batch.",
            400,
            "INVALID_ENROLLMENT",
          );
        }
        const enrolled = isStudentEnrolledOnDate({
          enrollmentDate: enr.enrollmentDate.toISOString().slice(0, 10),
          completionDate: enr.completionDate ? enr.completionDate.toISOString().slice(0, 10) : null,
          targetDate: input.attendanceDate,
          studentStatus: enr.student.status,
        });
        if (!enrolled) {
          throw new AttendanceServiceError(
            "One or more students were not actively enrolled on the selected historical attendance date.",
            409,
            "ENROLLMENT_INACTIVE_ON_DATE",
          );
        }
      }

      const markedCount = input.records.filter((r) => r.status !== "NOT_MARKED").length;
      if (input.submitImmediately && markedCount === 0) {
        throw new AttendanceServiceError(
          "Mark at least one eligible student before submitting daily attendance.",
          400,
          "EMPTY_REGISTER",
        );
      }
      const nextState = input.submitImmediately ? "SUBMITTED" : "DRAFT";

      const nowTs = new Date(
        Math.max(Date.now(), session ? session.updatedAt.getTime() + 1 : 0),
      );
      if (!session) {
        session = await tx.studentAttendanceSession.create({
          data: {
            schoolId: scope.schoolId,
            branchId: input.branchId,
            academicSessionId: input.academicSessionId,
            attendanceDate: dateObj,
            academicClassId: input.academicClassId,
            sectionId: input.sectionId ?? null,
            recordingMode: "DAILY",
            policyId: policy.id ?? null,
            submissionState: nextState,
            totalEligible: input.records.length,
            markedCount,
            submittedByUserId: input.submitImmediately ? scope.actorId : null,
            submittedAt: input.submitImmediately ? nowTs : null,
          },
        });
      } else {
        const lock = await tx.studentAttendanceSession.updateMany({
          where: {
            id: session.id,
            updatedAt: session.updatedAt,
            submissionState: session.submissionState,
          },
          data: {
            submissionState: nextState,
            totalEligible: input.records.length,
            markedCount,
            updatedAt: nowTs,
            ...(input.submitImmediately
              ? { submittedByUserId: scope.actorId, submittedAt: nowTs }
              : {}),
          },
        });
        if (lock.count === 0) {
          const latest = await tx.studentAttendanceSession.findFirst({ where: { id: session.id } });
          throw new AttendanceServiceError(
            "Attendance register was modified concurrently. Reload to see latest status.",
            409,
            "VERSION_CONFLICT",
            {
              serverVersion: latest?.updatedAt.getTime() ?? 0,
              serverRevisionToken: latest?.updatedAt.toISOString() ?? null,
              submissionState: latest?.submissionState ?? null,
            },
          );
        }
        session =
          (await tx.studentAttendanceSession.findFirst({ where: { id: session.id } })) ?? {
            ...session,
            submissionState: nextState,
            totalEligible: input.records.length,
            markedCount,
            updatedAt: nowTs,
          };
      }

      for (const rec of input.records) {
        const existing = await tx.studentDailyAttendance.findFirst({
          where: { schoolId: scope.schoolId, sessionId: session.id, studentId: rec.studentId },
          select: { id: true },
        });
        const cleanLateMinutes = rec.status === "LATE" ? rec.lateMinutes : 0;
        const data = {
          schoolId: scope.schoolId,
          sessionId: session.id,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          studentId: rec.studentId,
          studentEnrollmentId: rec.studentEnrollmentId,
          attendanceDate: dateObj,
          status: rec.status,
          isLate: rec.status === "LATE",
          lateMinutes: cleanLateMinutes,
          source: input.source,
          markedByUserId: scope.actorId,
          remarks: rec.remarks ?? null,
        };
        if (existing) {
          await tx.studentDailyAttendance.update({ where: { id: existing.id }, data });
        } else {
          await tx.studentDailyAttendance.create({ data });
        }
      }

      // Absence/Late alerts are triggered ONLY after submission (never for DRAFT or NOT_MARKED)
      const alertsQueued = input.submitImmediately
        ? await queueAbsenceAlertsInTx(
            tx,
            scope.schoolId,
            input.branchId,
            input.attendanceDate,
            input.records.map((r) => ({ studentId: r.studentId, status: r.status })),
          )
        : 0;

      await recordAttendanceAudit(tx, scope, {
        action: input.submitImmediately
          ? "STUDENT_ATTENDANCE_SUBMITTED"
          : "STUDENT_ATTENDANCE_DRAFT_SAVED",
        entityType: "student_attendance_session",
        entityId: session.id,
        metadata: {
          attendanceDate: input.attendanceDate,
          totalEligible: input.records.length,
          markedCount,
          alertsQueued,
        },
      });

      return { session, alertsQueued };
    },
    { requestedBranchId: input.branchId, requireFeatureKey: "attendance", allowTeacherAssignedScope: true },
  );

  await invalidateAttendanceWorkspaceCaches(result.session.schoolId);
  return result;
}

export async function transitionStudentAttendanceSession(params: {
  sessionId: string;
  action: "SUBMIT" | "FINALIZE" | "REOPEN";
  reason?: string;
  expectedVersion?: number;
  expectedRevisionToken?: string;
}) {
  const requiredPerm =
    params.action === "REOPEN"
      ? "attendance.reopen"
      : params.action === "FINALIZE"
        ? "attendance.finalize"
        : "attendance.submit";

  const updated = await runAttendanceTransaction(
    requiredPerm,
    async (tx, scope) => {
      const session = await tx.studentAttendanceSession.findFirst({
        where: { schoolId: scope.schoolId, id: params.sessionId },
      });
      if (!session) {
        throw new AttendanceServiceError("Attendance session not found.", 404, "SESSION_NOT_FOUND");
      }
      assertAttendanceBranchAuthorized(scope, session.branchId);
      const isoDate = session.attendanceDate.toISOString().slice(0, 10);
      await requireUnlockedAcademicSessionForAttendance(
        tx,
        scope.schoolId,
        session.academicSessionId,
      );
      await ensureAttendanceMonthUnlocked(tx, scope.schoolId, session.branchId, isoDate);
      if (scope.isTeacherAssigned || !scope.hasStaffSchoolOrBranchAccess) {
        await assertClassTeacherOrAuthorizedMarkerInTx(tx, scope, {
          branchId: session.branchId,
          academicClassId: session.academicClassId,
          academicSessionId: session.academicSessionId,
          attendanceDate: isoDate,
          sectionId: session.sectionId,
          timetableEntryId: session.timetableEntryId,
        });
      }

      if (
        (params.expectedVersion !== undefined || params.expectedRevisionToken !== undefined) &&
        !versionsMatch(session.updatedAt, params.expectedVersion, params.expectedRevisionToken)
      ) {
        throw new AttendanceServiceError(
          "Attendance register was modified concurrently before transition.",
          409,
          "VERSION_CONFLICT",
          {
            serverVersion: session.updatedAt.getTime(),
            serverRevisionToken: session.updatedAt.toISOString(),
            submissionState: session.submissionState,
          },
        );
      }

    if (params.action === "SUBMIT") {
      if (session.submissionState === "FINALIZED" || session.submissionState === "LOCKED") {
        throw new AttendanceServiceError(
          "Finalized session cannot revert to submitted directly.",
          409,
          "INVALID_STATE",
        );
      }
      if (session.submissionState === "SUBMITTED") {
        throw new AttendanceServiceError(
          "Attendance session has already been submitted.",
          409,
          "ALREADY_SUBMITTED",
          {
            serverVersion: session.updatedAt.getTime(),
            serverRevisionToken: session.updatedAt.toISOString(),
            submissionState: session.submissionState,
          },
        );
      }
      const rows = await tx.studentDailyAttendance.findMany({
        where: { schoolId: scope.schoolId, sessionId: session.id },
        select: { studentId: true, status: true },
      });
      if (rows.length === 0 || rows.every((r) => r.status === "NOT_MARKED")) {
        throw new AttendanceServiceError(
          "Mark at least one student before submitting this register.",
          409,
          "EMPTY_REGISTER",
        );
      }
      const alertsQueued = await queueAbsenceAlertsInTx(
        tx,
        scope.schoolId,
        session.branchId,
        isoDate,
        rows.map((r) => ({ studentId: r.studentId, status: r.status as StudentAttendanceStatus })),
      );
      const nextTs = new Date(Math.max(Date.now(), session.updatedAt.getTime() + 1));
      const lock = await tx.studentAttendanceSession.updateMany({
        where: {
          id: session.id,
          updatedAt: session.updatedAt,
          submissionState: session.submissionState,
        },
        data: {
          submissionState: "SUBMITTED",
          submittedByUserId: scope.actorId,
          submittedAt: nextTs,
          updatedAt: nextTs,
        },
      });
      if (lock.count === 0) {
        const latest = await tx.studentAttendanceSession.findFirst({ where: { id: session.id } });
        throw new AttendanceServiceError(
          "Attendance session changed concurrently before submit.",
          409,
          "VERSION_CONFLICT",
          {
            serverVersion: latest?.updatedAt.getTime() ?? 0,
            serverRevisionToken: latest?.updatedAt.toISOString() ?? null,
            submissionState: latest?.submissionState ?? null,
          },
        );
      }
      const next =
        (await tx.studentAttendanceSession.findFirst({ where: { id: session.id } })) ?? session;
      await recordAttendanceAudit(tx, scope, {
        action: "STUDENT_ATTENDANCE_SUBMITTED",
        entityType: "student_attendance_session",
        entityId: session.id,
        metadata: { attendanceDate: isoDate, alertsQueued },
      });
      return { session: next, alertsQueued };
    }

    if (params.action === "FINALIZE") {
      const next = await tx.studentAttendanceSession.update({
        where: { id: session.id },
        data: {
          submissionState: "FINALIZED",
          finalizedByUserId: scope.actorId,
          finalizedAt: new Date(),
        },
      });
      const rows = await tx.studentDailyAttendance.findMany({
        where: { schoolId: scope.schoolId, sessionId: session.id },
        select: { studentId: true, status: true },
      });
      const alertsQueued = await queueAbsenceAlertsInTx(
        tx,
        scope.schoolId,
        session.branchId,
        isoDate,
        rows.map((r) => ({ studentId: r.studentId, status: r.status as StudentAttendanceStatus })),
      );
      for (const r of rows) {
        if (r.status === "ABSENT") {
          await enqueueCommunicationOutboxEventInTx(tx, {
            schoolId: scope.schoolId,
            branchId: session.branchId,
            aggregateType: "StudentAttendanceSession",
            aggregateId: session.id,
            eventName: "student.attendance.confirmed_absent",
            idempotencyKey: `att:absent:${session.id}:${r.studentId}:${isoDate}`,
            payload: {
              studentId: r.studentId,
              attendance_date: isoDate,
              isAttendanceFinalized: true,
            },
          });
        }
      }
      await recordAttendanceAudit(tx, scope, {
        action: "STUDENT_ATTENDANCE_FINALIZED",
        entityType: "student_attendance_session",
        entityId: session.id,
        metadata: { attendanceDate: isoDate, alertsQueued },
      });
      return { session: next, alertsQueued };
    }

    if (!params.reason || params.reason.trim().length < 5) {
      throw new AttendanceServiceError(
        "A detailed audit reason is required to reopen attendance.",
        400,
        "REASON_REQUIRED",
      );
    }
    const reopened = await tx.studentAttendanceSession.update({
      where: { id: session.id },
      data: { submissionState: "DRAFT", reopenedReason: params.reason.trim() },
    });
    await recordAttendanceAudit(tx, scope, {
      action: "STUDENT_ATTENDANCE_REOPENED",
      entityType: "student_attendance_session",
      entityId: session.id,
      metadata: { attendanceDate: isoDate, reasonLength: params.reason.trim().length },
    });
    return { session: reopened, alertsQueued: 0 };
  }, { allowTeacherAssignedScope: params.action === "SUBMIT" });

  await invalidateAttendanceWorkspaceCaches(updated.session.schoolId);
  return updated;
}

export async function markStudentPeriodAttendanceBatch(rawInput: unknown) {
  const input = markStudentPeriodAttendanceBatchSchema.parse(rawInput);
  const res = await runAttendanceTransaction(
    ["attendance.mark", "attendance.submit"],
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionForAttendance(
        tx,
        scope.schoolId,
        input.academicSessionId,
      );
      await ensureAttendanceMonthUnlocked(tx, scope.schoolId, input.branchId, input.attendanceDate);
      await assertClassTeacherOrAuthorizedMarkerInTx(tx, scope, {
        branchId: input.branchId,
        academicClassId: input.academicClassId,
        academicSessionId: input.academicSessionId,
        attendanceDate: input.attendanceDate,
        sectionId: input.sectionId,
        timetableEntryId: input.timetableEntryId,
      });

      const entry = await tx.timetableEntry.findFirst({
        where: { schoolId: scope.schoolId, id: input.timetableEntryId },
        select: { id: true, sectionId: true, teachingGroupId: true, subjectId: true },
      });
      if (!entry) {
        throw new AttendanceServiceError(
          "Referenced timetable entry was not found.",
          404,
          "TIMETABLE_ENTRY_NOT_FOUND",
        );
      }

      // When teachingGroupId exists (electives/batches), strictly verify student belongs to the teaching group!
      if (entry.teachingGroupId) {
        const members = await tx.teachingGroupMember.findMany({
          where: { schoolId: scope.schoolId, teachingGroupId: entry.teachingGroupId },
          select: { studentId: true },
        });
        const memberSet = new Set(members.map((m) => m.studentId));
        for (const r of input.records) {
          if (!memberSet.has(r.studentId)) {
            throw new AttendanceServiceError(
              "Student is not enrolled in this elective teaching group and cannot be marked absent for it.",
              409,
              "NOT_IN_TEACHING_GROUP",
            );
          }
        }
      }

      const dateObj = new Date(`${input.attendanceDate}T00:00:00.000Z`);
      let session = await tx.studentAttendanceSession.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          attendanceDate: dateObj,
          timetableEntryId: input.timetableEntryId,
          recordingMode: "PERIOD",
        },
      });

      if (
        session &&
        (session.submissionState === "FINALIZED" || session.submissionState === "LOCKED")
      ) {
        throw new AttendanceServiceError(
          "Period attendance session is already finalized.",
          409,
          "SESSION_FINALIZED",
        );
      }

      const markedCount = input.records.filter((r) => r.status !== "NOT_MARKED").length;
      const periodState = input.submitImmediately ? "SUBMITTED" : "DRAFT";
      if (!session) {
        session = await tx.studentAttendanceSession.create({
          data: {
            schoolId: scope.schoolId,
            branchId: input.branchId,
            academicSessionId: input.academicSessionId,
            attendanceDate: dateObj,
            academicClassId: input.academicClassId,
            sectionId: input.sectionId ?? entry.sectionId ?? null,
            teachingGroupId: input.teachingGroupId ?? entry.teachingGroupId ?? null,
            timetableEntryId: input.timetableEntryId,
            timetableVersionId: input.timetableVersionId,
            subjectId: input.subjectId,
            recordingMode: "PERIOD",
            submissionState: periodState,
            totalEligible: input.records.length,
            markedCount,
            submittedByUserId: input.submitImmediately ? scope.actorId : null,
            submittedAt: input.submitImmediately ? new Date() : null,
          },
        });
      } else {
        if (
          (input.expectedVersion !== undefined || input.expectedRevisionToken !== undefined) &&
          !versionsMatch(session.updatedAt, input.expectedVersion, input.expectedRevisionToken)
        ) {
          throw new AttendanceServiceError(
            "Period attendance was updated concurrently. Reload before saving.",
            409,
            "VERSION_CONFLICT",
            {
              serverVersion: session.updatedAt.getTime(),
              serverRevisionToken: session.updatedAt.toISOString(),
              submissionState: session.submissionState,
            },
          );
        }
        session = await tx.studentAttendanceSession.update({
          where: { id: session.id },
          data: {
            totalEligible: input.records.length,
            markedCount,
            submissionState: periodState,
            ...(input.submitImmediately
              ? { submittedByUserId: scope.actorId, submittedAt: new Date() }
              : {}),
          },
        });
      }

      for (const rec of input.records) {
        const existing = await tx.studentPeriodAttendance.findFirst({
          where: {
            schoolId: scope.schoolId,
            attendanceDate: dateObj,
            timetableEntryId: input.timetableEntryId,
            studentId: rec.studentId,
          },
          select: { id: true },
        });
        const data = {
          schoolId: scope.schoolId,
          sessionId: session.id,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          attendanceDate: dateObj,
          timetableEntryId: input.timetableEntryId,
          timetableVersionId: input.timetableVersionId,
          subjectId: input.subjectId,
          teachingGroupId: input.teachingGroupId ?? entry.teachingGroupId ?? null,
          studentId: rec.studentId,
          studentEnrollmentId: rec.studentEnrollmentId,
          conductedByEmployeeId: input.conductedByEmployeeId ?? null,
          status: rec.status,
          lateMinutes: rec.lateMinutes,
          remarks: rec.remarks ?? null,
        };
        if (existing) {
          await tx.studentPeriodAttendance.update({ where: { id: existing.id }, data });
        } else {
          await tx.studentPeriodAttendance.create({ data });
        }
      }

      await recordAttendanceAudit(tx, scope, {
        action: "STUDENT_PERIOD_ATTENDANCE_SAVED",
        entityType: "student_attendance_session",
        entityId: session.id,
        metadata: { attendanceDate: input.attendanceDate, markedCount },
      });

      return { session, markedCount };
    },
    { requestedBranchId: input.branchId, requireFeatureKey: "attendance", allowTeacherAssignedScope: true },
  );

  await invalidateAttendanceWorkspaceCaches(res.session.schoolId);
  return res;
}

export async function getStudentPeriodRegister(params: {
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  sectionId?: string | null;
  timetableEntryId: string;
  attendanceDate: string;
}) {
  return runAttendanceTransaction(
    ["attendance.view", "attendance.mark"],
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, params.branchId);
      const targetDt = new Date(`${params.attendanceDate}T00:00:00.000Z`);
      if (
        Number.isNaN(targetDt.getTime()) ||
        targetDt.toISOString().slice(0, 10) !== params.attendanceDate
      ) {
        throw new AttendanceServiceError("Invalid attendance date.", 400, "INVALID_DATE");
      }

      const cls = await tx.academicClass.findFirst({
        where: {
          schoolId: scope.schoolId,
          id: params.academicClassId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
        },
        select: { id: true, code: true, name: true },
      });
      if (!cls) {
        throw new AttendanceServiceError("Academic class not found.", 404, "CLASS_NOT_FOUND");
      }

      const section = params.sectionId
        ? await tx.classSection.findFirst({
            where: {
              schoolId: scope.schoolId,
              id: params.sectionId,
              branchId: params.branchId,
              academicSessionId: params.academicSessionId,
              academicClassId: params.academicClassId,
            },
            select: { id: true, code: true, name: true },
          })
        : null;
      if (params.sectionId && !section) {
        throw new AttendanceServiceError("Class section not found.", 404, "SECTION_NOT_FOUND");
      }

      await assertClassTeacherOrAuthorizedMarkerInTx(tx, scope, {
        branchId: params.branchId,
        academicClassId: params.academicClassId,
        academicSessionId: params.academicSessionId,
        attendanceDate: params.attendanceDate,
        sectionId: params.sectionId,
        timetableEntryId: params.timetableEntryId,
      });

      const entry = await tx.timetableEntry.findFirst({
        where: { schoolId: scope.schoolId, id: params.timetableEntryId },
        select: {
          id: true,
          versionId: true,
          subjectId: true,
          sectionId: true,
          teachingGroupId: true,
        },
      });
      if (!entry) {
        throw new AttendanceServiceError("Timetable period not found.", 404, "TIMETABLE_ENTRY_NOT_FOUND");
      }

      const holidaySet = await getHolidayDatesInRangeInTx(tx, scope.schoolId, {
        branchId: params.branchId,
        academicSessionId: params.academicSessionId,
        startDate: params.attendanceDate,
        endDate: params.attendanceDate,
      });

      const policy = await resolveEffectiveAttendancePolicyInTx(tx, scope.schoolId, {
        audience: "STUDENT",
        branchId: params.branchId,
        academicSessionId: params.academicSessionId,
        onDate: params.attendanceDate,
      });

      let groupMemberIds: Set<string> | null = null;
      if (entry.teachingGroupId) {
        const members = await tx.teachingGroupMember.findMany({
          where: { schoolId: scope.schoolId, teachingGroupId: entry.teachingGroupId },
          select: { studentId: true },
        });
        groupMemberIds = new Set(members.map((m) => m.studentId));
      }

      const enrollments = await tx.studentEnrollment.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
          status: { not: "CANCELLED" },
          className: { in: [cls.name, cls.code] },
          ...(section ? { sectionName: { in: [section.name, section.code] } } : {}),
          ...(groupMemberIds ? { studentId: { in: [...groupMemberIds] } } : {}),
        },
        include: {
          student: {
            select: {
              id: true,
              admissionNumber: true,
              preferredDisplayName: true,
              status: true,
            },
          },
        },
        orderBy: [{ rollNumber: "asc" }, { createdAt: "asc" }],
      });

      const eligibleByStudent = new Map<string, (typeof enrollments)[number]>();
      for (const e of enrollments) {
        if (
          !isStudentEnrolledOnDate({
            enrollmentDate: e.enrollmentDate.toISOString().slice(0, 10),
            completionDate: e.completionDate ? e.completionDate.toISOString().slice(0, 10) : null,
            targetDate: params.attendanceDate,
            studentStatus: e.student.status,
          })
        ) {
          continue;
        }
        const existing = eligibleByStudent.get(e.studentId);
        if (!existing || (e.status === "ACTIVE" && existing.status !== "ACTIVE")) {
          eligibleByStudent.set(e.studentId, e);
        }
      }
      const eligibleEnrollments = [...eligibleByStudent.values()].sort((a, b) => {
        const rollCmp = compareRollNumbersNatural(a.rollNumber, b.rollNumber);
        if (rollCmp !== 0) return rollCmp;
        const nameCmp = a.student.preferredDisplayName.localeCompare(
          b.student.preferredDisplayName,
          undefined,
          { sensitivity: "base" },
        );
        if (nameCmp !== 0) return nameCmp;
        return a.student.admissionNumber.localeCompare(b.student.admissionNumber);
      });

      const session = await tx.studentAttendanceSession.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
          attendanceDate: targetDt,
          timetableEntryId: params.timetableEntryId,
          recordingMode: "PERIOD",
        },
      });

      const existingRows = session
        ? await tx.studentPeriodAttendance.findMany({
            where: {
              schoolId: scope.schoolId,
              attendanceDate: targetDt,
              timetableEntryId: params.timetableEntryId,
            },
          })
        : [];
      const rowMap = new Map(existingRows.map((r) => [r.studentId, r]));

      const studentIds = eligibleEnrollments.map((e) => e.studentId);
      const approvedLeaves = studentIds.length
        ? await tx.leaveApplication.findMany({
            where: {
              schoolId: scope.schoolId,
              applicantKind: "STUDENT",
              studentId: { in: studentIds },
              status: "APPROVED",
              startDate: { lte: targetDt },
              endDate: { gte: targetDt },
            },
            select: { studentId: true, leaveType: { select: { name: true } } },
          })
        : [];
      const leaveMap = new Map(approvedLeaves.map((l) => [l.studentId!, l.leaveType.name]));

      const roster = eligibleEnrollments.map((e) => {
        const existing = rowMap.get(e.studentId);
        const approvedLeaveName = leaveMap.get(e.studentId) ?? null;
        const suggestedStatus: StudentAttendanceStatus = existing
          ? (existing.status as StudentAttendanceStatus)
          : holidaySet.has(params.attendanceDate)
            ? "NOT_REQUIRED"
            : approvedLeaveName
              ? "APPROVED_LEAVE"
              : "NOT_MARKED";

        return {
          recordId: existing?.id ?? null,
          studentId: e.studentId,
          studentEnrollmentId: e.id,
          admissionNumber: e.student.admissionNumber,
          studentName: e.student.preferredDisplayName,
          rollNumber: e.rollNumber ?? null,
          status: suggestedStatus,
          isLate: suggestedStatus === "LATE",
          lateMinutes: existing?.lateMinutes ?? 0,
          remarks:
            existing?.remarks ??
            (approvedLeaveName ? `Approved Leave: ${approvedLeaveName}` : null),
          hasApprovedLeave: Boolean(approvedLeaveName),
          leaveTypeName: approvedLeaveName,
          hasLeaveConflict: Boolean(
            approvedLeaveName &&
              existing &&
              ["PRESENT", "ABSENT", "LATE", "HALF_DAY", "EXCUSED_ABSENCE"].includes(existing.status),
          ),
        };
      });

      const unmarkedCount = roster.filter((r) => r.status === "NOT_MARKED").length;
      return {
        isHoliday: holidaySet.has(params.attendanceDate),
        timetableEntryId: entry.id,
        timetableVersionId: entry.versionId,
        subjectId: entry.subjectId,
        teachingGroupId: entry.teachingGroupId ?? null,
        policy,
        session: session
          ? {
              id: session.id,
              submissionState: session.submissionState,
              submittedAt: session.submittedAt,
              finalizedAt: session.finalizedAt,
              updatedAt: session.updatedAt,
              version: session.updatedAt.getTime(),
              revisionToken: session.updatedAt.toISOString(),
            }
          : null,
        summary: {
          totalEligible: roster.length,
          markedCount: roster.length - unmarkedCount,
          unmarkedCount,
          presentCount: roster.filter((r) => r.status === "PRESENT").length,
          absentCount: roster.filter((r) => r.status === "ABSENT").length,
          lateCount: roster.filter((r) => r.status === "LATE").length,
          halfDayCount: roster.filter((r) => r.status === "HALF_DAY").length,
          approvedLeaveCount: roster.filter((r) => r.status === "APPROVED_LEAVE").length,
          excusedAbsenceCount: roster.filter((r) => r.status === "EXCUSED_ABSENCE").length,
          notRequiredCount: roster.filter((r) => r.status === "NOT_REQUIRED").length,
        },
        roster,
      };
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: params.branchId, allowTeacherAssignedScope: true },
  );
}

export async function reconcileStudentDailyAndPeriod(params: {
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  sectionId?: string | null;
  attendanceDate: string;
}) {
  return runAttendanceTransaction(
    ["attendance.view", "attendance.approve", "attendance.finalize"],
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, params.branchId);
      const dateObj = new Date(`${params.attendanceDate}T00:00:00.000Z`);

      const dailySession = await tx.studentAttendanceSession.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
          academicClassId: params.academicClassId,
          sectionId: params.sectionId ?? null,
          attendanceDate: dateObj,
          recordingMode: "DAILY",
        },
        select: { id: true },
      });

      const dailyRows = dailySession
        ? await tx.studentDailyAttendance.findMany({
            where: { schoolId: scope.schoolId, sessionId: dailySession.id },
            include: { student: { select: { preferredDisplayName: true } } },
          })
        : [];

      const periodSessions = await tx.studentAttendanceSession.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          academicSessionId: params.academicSessionId,
          academicClassId: params.academicClassId,
          ...(params.sectionId ? { sectionId: params.sectionId } : {}),
          attendanceDate: dateObj,
          recordingMode: "PERIOD",
        },
        select: { id: true },
      });

      const periodRows = periodSessions.length
        ? await tx.studentPeriodAttendance.findMany({
            where: {
              schoolId: scope.schoolId,
              sessionId: { in: periodSessions.map((s) => s.id) },
            },
            select: { studentId: true, status: true },
          })
        : [];

      const discrepancies = reconcileDailyAndPeriodAttendance({
        attendanceDate: params.attendanceDate,
        dailyRows: dailyRows.map((d) => ({
          studentId: d.studentId,
          status: d.status as StudentAttendanceStatus,
        })),
        periodRows: periodRows.map((p) => ({
          studentId: p.studentId,
          status: p.status as StudentAttendanceStatus,
        })),
      });

      // Flag affected daily rows without overwriting authoritative daily status
      for (const d of discrepancies) {
        await tx.studentDailyAttendance.updateMany({
          where: {
            schoolId: scope.schoolId,
            attendanceDate: dateObj,
            studentId: d.studentId,
          },
          data: {
            isDiscrepancyFlagged: true,
            discrepancyNotes: d.reason,
          },
        });
      }

      return {
        attendanceDate: params.attendanceDate,
        discrepancyCount: discrepancies.length,
        discrepancies,
      };
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: params.branchId },
  );
}

export async function getStudentAttendanceProfileSummary(
  studentId: string,
  params?: { yearMonth?: string; academicSessionId?: string | null },
) {
  return runAttendanceTransaction(
    ["attendance.view", "students.view"],
    async (tx, scope) => {
      if (scope.accessMode === "SELF_STUDENT" && studentId !== scope.selfStudentId) {
        throw new AttendanceServiceError("You may only access your own attendance profile.", 403, "FORBIDDEN");
      }
      if (scope.accessMode === "LINKED_GUARDIAN" && !scope.verifiedGuardianStudentIds.includes(studentId)) {
        throw new AttendanceServiceError("You may only access verified linked student attendance.", 403, "FORBIDDEN");
      }

      const student = await tx.student.findFirst({
        where: { schoolId: scope.schoolId, id: studentId },
        select: {
          id: true,
          preferredDisplayName: true,
          admissionNumber: true,
          currentBranchId: true,
        },
      });
      if (!student) {
        throw new AttendanceServiceError("Student not found.", 404, "STUDENT_NOT_FOUND");
      }
      if (scope.accessMode === "STAFF" && !scope.hasStaffSchoolOrBranchAccess && scope.employeeId) {
        const activeEnr = await tx.studentEnrollment.findFirst({
          where: {
            schoolId: scope.schoolId,
            studentId,
            status: "ACTIVE",
            ...(scope.activeAcademicSessionId
              ? { academicSessionId: scope.activeAcademicSessionId }
              : {}),
          },
          select: { className: true, sectionName: true, academicSessionId: true, branchId: true },
        });
        if (!activeEnr) {
          throw new AttendanceServiceError("Student is not enrolled in an assigned class.", 403, "FORBIDDEN");
        }
        const [matchingSubject, matchingClassTeacher, matchingSection] = await Promise.all([
          tx.teacherAcademicAssignment.findFirst({
            where: {
              schoolId: scope.schoolId,
              employeeId: scope.employeeId,
              academicSessionId: activeEnr.academicSessionId,
              status: "ACTIVE",
              academicClass: { OR: [{ name: activeEnr.className }, { code: activeEnr.className }] },
              ...(activeEnr.sectionName
                ? { OR: [{ sectionId: null }, { section: { OR: [{ name: activeEnr.sectionName }, { code: activeEnr.sectionName }] } }] }
                : {}),
            },
            select: { id: true },
          }),
          tx.classTeacherAssignment.findFirst({
            where: {
              schoolId: scope.schoolId,
              employeeId: scope.employeeId,
              academicSessionId: activeEnr.academicSessionId,
              isActive: true,
              section: {
                academicClass: { OR: [{ name: activeEnr.className }, { code: activeEnr.className }] },
                ...(activeEnr.sectionName ? { OR: [{ name: activeEnr.sectionName }, { code: activeEnr.sectionName }] } : {}),
              },
            },
            select: { id: true },
          }),
          tx.classSection.findFirst({
            where: {
              schoolId: scope.schoolId,
              academicSessionId: activeEnr.academicSessionId,
              OR: [
                { classTeacherEmployeeId: scope.employeeId },
                { assistantClassTeacherEmployeeId: scope.employeeId },
              ],
              academicClass: { OR: [{ name: activeEnr.className }, { code: activeEnr.className }] },
              ...(activeEnr.sectionName ? { OR: [{ name: activeEnr.sectionName }, { code: activeEnr.sectionName }] } : {}),
            },
            select: { id: true },
          }),
        ]);
        if (!matchingSubject && !matchingClassTeacher && !matchingSection) {
          throw new AttendanceServiceError("You are not assigned to this student's class.", 403, "FORBIDDEN");
        }
      } else if (student.currentBranchId) {
        assertAttendanceBranchAuthorized(scope, student.currentBranchId);
      }

      const yearMonth = params?.yearMonth ?? new Date().toISOString().slice(0, 7);
      const monthStart = new Date(`${yearMonth}-01T00:00:00.000Z`);
      const nextMonthDt = new Date(
        Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0),
      );

      const records = await tx.studentDailyAttendance.findMany({
        where: {
          schoolId: scope.schoolId,
          studentId,
          ...(params?.academicSessionId ? { academicSessionId: params.academicSessionId } : {}),
          attendanceDate: { gte: monthStart, lte: nextMonthDt },
        },
        orderBy: { attendanceDate: "asc" },
      });

      const policy = await resolveEffectiveAttendancePolicyInTx(tx, scope.schoolId, {
        audience: "STUDENT",
        branchId: student.currentBranchId,
        academicSessionId: params?.academicSessionId ?? scope.activeAcademicSessionId,
      });

      const pct = calculateStudentAttendancePercentage(
        records.map((r) => ({
          attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
          status: r.status as StudentAttendanceStatus,
        })),
        policy,
      );

      return {
        student,
        yearMonth,
        policyName: policy.name ?? "Default Policy",
        percentage: pct,
        calendarEntries: records.map((r) => ({
          id: r.id,
          attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
          status: r.status,
          isLate: r.isLate,
          lateMinutes: r.lateMinutes,
          remarks: r.remarks,
        })),
      };
    },
    {
      allowSuspendedSchoolReadOnly: true,
      allowSelfStudentAccess: true,
      allowGuardianStudentAccess: true,
      allowTeacherAssignedScope: true,
    },
  );
}

export async function issueQrAttendanceSession(rawInput: unknown) {
  const input = createQrAttendanceSessionSchema.parse(rawInput);
  return runAttendanceTransaction(
    ["attendance.manage_qr", "attendance.mark"],
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, input.branchId);
      const sessionId = randomUUID();
      const challenge = createSignedQrChallenge({
        schoolId: scope.schoolId,
        branchId: input.branchId,
        sessionId,
        targetKind: input.targetKind,
        ttlSeconds: input.ttlSeconds,
      });

      const qrRow = await tx.qrAttendanceSession.create({
        data: {
          id: sessionId,
          schoolId: scope.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId ?? scope.activeAcademicSessionId ?? null,
          targetKind: input.targetKind,
          classSectionId: input.classSectionId ?? null,
          timetableEntryId: input.timetableEntryId ?? null,
          challengeNonceHash: challenge.nonceHash,
          expiresAt: challenge.expiresAt,
          isRevoked: false,
          createdByUserId: scope.actorId,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "QR_ATTENDANCE_SESSION_CREATED",
        entityType: "qr_attendance_session",
        entityId: qrRow.id,
        metadata: { targetKind: qrRow.targetKind, ttlSeconds: input.ttlSeconds },
      });

      return {
        sessionId: qrRow.id,
        targetKind: qrRow.targetKind,
        expiresAt: qrRow.expiresAt.toISOString(),
        token: challenge.token,
      };
    },
    { requestedBranchId: input.branchId, allowTeacherAssignedScope: true },
  );
}

export async function verifyAndRecordQrScan(rawInput: unknown) {
  const input = verifyQrAttendanceScanSchema.parse(rawInput);
  return runAttendanceTransaction(
    ["attendance.mark", "attendance.manage_qr"],
    async (tx, scope) => {
      const check = verifySignedQrChallenge({
        token: input.token,
        expectedSchoolId: scope.schoolId,
      });
      if (!check.valid) {
        throw new AttendanceServiceError(check.reason, 400, "QR_INVALID");
      }

      const session = await tx.qrAttendanceSession.findFirst({
        where: {
          schoolId: scope.schoolId,
          id: check.payload.sessionId,
        },
      });
      if (!session || session.isRevoked) {
        throw new AttendanceServiceError(
          "QR attendance session was revoked or not found.",
          403,
          "QR_REVOKED",
        );
      }
      if (session.expiresAt.getTime() <= Date.now()) {
        throw new AttendanceServiceError("QR attendance session has expired.", 410, "QR_EXPIRED");
      }
      if (session.challengeNonceHash !== check.nonceHash) {
        throw new AttendanceServiceError("QR challenge nonce mismatch.", 403, "QR_NONCE_MISMATCH");
      }

      const duplicate = await tx.qrAttendanceScan.findFirst({
        where: { schoolId: scope.schoolId, qrSessionId: session.id, entityId: input.entityId },
        select: { id: true, scannedAt: true },
      });
      if (duplicate) {
        return { deduplicated: true, scanId: duplicate.id, scannedAt: duplicate.scannedAt };
      }

      const scan = await tx.qrAttendanceScan.create({
        data: {
          schoolId: scope.schoolId,
          qrSessionId: session.id,
          actorUserId: scope.actorId,
          entityId: input.entityId,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "QR_ATTENDANCE_SCAN_VERIFIED",
        entityType: "qr_attendance_scan",
        entityId: scan.id,
        metadata: { targetKind: session.targetKind },
      });

      return {
        deduplicated: false,
        scanId: scan.id,
        targetKind: session.targetKind,
        branchId: session.branchId,
        scannedAt: scan.scannedAt,
      };
    },
  );
}

export async function stageAndCommitAttendanceImport(params: {
  scope: "STUDENT_DAILY" | "EMPLOYEE_DAILY";
  branchId: string;
  academicSessionId?: string | null;
  fileName: string;
  format: "csv" | "xlsx";
  base64Content: string;
  dryRun?: boolean;
}) {
  return runAttendanceTransaction(
    "attendance.import",
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, params.branchId);
      const rawBuf = Buffer.from(params.base64Content, "base64");
      const parsed =
        params.format === "xlsx"
          ? await parseXlsxBuffer(rawBuf)
          : parseCsvTable(rawBuf.toString("utf8"));

      let validCount = 0;
      let invalidCount = 0;
      const evaluatedRows: Array<{
        rowNumber: number;
        payload: Record<string, string>;
        errors: string[];
      }> = [];

      for (let i = 0; i < parsed.rows.length; i += 1) {
        const row = parsed.rows[i]!;
        const errors: string[] = [];
        const dt = row.attendance_date ?? "";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) {
          errors.push("attendance_date must be YYYY-MM-DD");
        }
        if (params.scope === "STUDENT_DAILY") {
          if (!row.admission_number) errors.push("Missing admission_number");
          if (!row.attendance_status) errors.push("Missing attendance_status");
        } else {
          if (!row.employee_code) errors.push("Missing employee_code");
          if (!row.attendance_status) errors.push("Missing attendance_status");
        }
        if (errors.length === 0) validCount += 1;
        else invalidCount += 1;
        evaluatedRows.push({ rowNumber: i + 1, payload: row, errors });
      }

      const batch = await tx.attendanceImportBatch.create({
        data: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          entityScope: params.scope,
          fileName: params.fileName.slice(0, 250),
          fileType: params.format.toUpperCase(),
          status: params.dryRun ? "VALIDATED" : "COMPLETED",
          totalRows: evaluatedRows.length,
          validRows: validCount,
          invalidRows: invalidCount,
          importedRows: params.dryRun ? 0 : validCount,
          failedRows: invalidCount,
          createdByUserId: scope.actorId,
          completedAt: params.dryRun ? null : new Date(),
        },
      });

      for (const r of evaluatedRows) {
        await tx.attendanceImportRow.create({
          data: {
            schoolId: scope.schoolId,
            batchId: batch.id,
            rowNumber: r.rowNumber,
            rawPayload: r.payload,
            validationErrors: r.errors,
            rowStatus: r.errors.length === 0 ? (params.dryRun ? "VALID" : "IMPORTED") : "INVALID",
            errorMessage: r.errors.join("; ") || null,
          },
        });
      }

      // Note: deterministic hash signature of uploaded content recorded safely without leaking PII
      const contentHash = createHash("sha256").update(rawBuf).digest("hex").slice(0, 16);
      await recordAttendanceAudit(tx, scope, {
        action: params.dryRun ? "ATTENDANCE_IMPORT_STAGED" : "ATTENDANCE_IMPORT_COMMITTED",
        entityType: "attendance_import_batch",
        entityId: batch.id,
        metadata: {
          entityScope: params.scope,
          totalRows: evaluatedRows.length,
          invalidRows: invalidCount,
          contentHash,
        },
      });

      return { batch, rows: evaluatedRows.slice(0, 50) };
    },
    { requestedBranchId: params.branchId },
  );
}
