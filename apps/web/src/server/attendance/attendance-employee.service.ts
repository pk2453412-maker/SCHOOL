import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  buildAttendanceExportXlsx,
  calculateEmployeeShiftSummary,
  generateAttendancePdf,
  hashDeviceApiKey,
  serializeAttendanceExportCsv,
  SimulatedDevAttendanceDeviceAdapter,
  verifyDeviceApiKey,
} from "@arclivo/attendance";
import {
  assignEmployeeShiftSchema,
  createAttendanceCorrectionSchema,
  createEmployeeWorkShiftSchema,
  finalizeMonthlyAttendanceSchema,
  recordEmployeePunchSchema,
} from "@arclivo/attendance/schemas";
import type {
  AttendanceEventSource,
  EmployeeAttendanceStatus,
  EmployeePunchEventType,
  StudentAttendanceStatus,
  ShiftScheduleRule,
} from "@arclivo/attendance/types";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  AttendanceServiceError,
  assertAttendanceBranchAuthorized,
  ensureAttendanceMonthUnlocked,
  getAllowedAttendanceBranchFilterList,
  getHolidayDatesInRangeInTx,
  getCurrentSchoolDateIso,
  invalidateAttendanceWorkspaceCaches,
  recordAttendanceAudit,
  resolveEffectiveAttendancePolicyInTx,
  runAttendanceTransaction,
  writeAttendancePrivateFile,
} from "./attendance-auth";

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

async function resolveShiftForEmployeeDateInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  employeeId: string,
  branchId: string,
  attendanceDateIso: string,
): Promise<{ id: string | null; rule: ShiftScheduleRule }> {
  const dt = new Date(`${attendanceDateIso}T00:00:00.000Z`);
  const assignment = await tx.employeeShiftAssignment.findFirst({
    where: {
      schoolId,
      employeeId,
      isActive: true,
      effectiveFrom: { lte: dt },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: dt } }],
    },
    include: { workShift: true },
    orderBy: [{ effectiveFrom: "desc" }],
  });

  if (assignment?.workShift) {
    const s = assignment.workShift;
    return {
      id: s.id,
      rule: {
        code: s.code,
        name: s.name,
        startTime: s.startTime,
        endTime: s.endTime,
        startMinute: s.startMinute,
        endMinute: s.endMinute,
        isOvernight: s.isOvernight,
        breakMinutes: s.breakMinutes,
        graceMinutes: s.graceMinutes,
        workingWeekdays: Array.isArray(s.workingWeekdays) ? (s.workingWeekdays as number[]) : [1, 2, 3, 4, 5],
      },
    };
  }

  const branchDefault = await tx.employeeWorkShift.findFirst({
    where: { schoolId, branchId, isActive: true },
    orderBy: { createdAt: "asc" },
  });

  if (branchDefault) {
    return {
      id: branchDefault.id,
      rule: {
        code: branchDefault.code,
        name: branchDefault.name,
        startTime: branchDefault.startTime,
        endTime: branchDefault.endTime,
        startMinute: branchDefault.startMinute,
        endMinute: branchDefault.endMinute,
        isOvernight: branchDefault.isOvernight,
        breakMinutes: branchDefault.breakMinutes,
        graceMinutes: branchDefault.graceMinutes,
        workingWeekdays: Array.isArray(branchDefault.workingWeekdays)
          ? (branchDefault.workingWeekdays as number[])
          : [1, 2, 3, 4, 5],
      },
    };
  }

  return {
    id: null,
    rule: {
      code: "DEFAULT-DAY",
      name: "Default Day Shift",
      startTime: "09:00",
      endTime: "17:00",
      startMinute: 9 * 60,
      endMinute: 17 * 60,
      isOvernight: false,
      breakMinutes: 30,
      graceMinutes: 10,
      workingWeekdays: [1, 2, 3, 4, 5],
    },
  };
}

async function recomputeEmployeeDailySummaryInTx(
  tx: Prisma.TransactionClient,
  params: {
    schoolId: string;
    branchId: string;
    employeeId: string;
    attendanceDate: string;
    source: string;
  },
) {
  const dateObj = new Date(`${params.attendanceDate}T00:00:00.000Z`);
  const { id: workShiftId, rule } = await resolveShiftForEmployeeDateInTx(
    tx,
    params.schoolId,
    params.employeeId,
    params.branchId,
    params.attendanceDate,
  );

  const policy = await resolveEffectiveAttendancePolicyInTx(tx, params.schoolId, {
    audience: "EMPLOYEE",
    branchId: params.branchId,
    onDate: params.attendanceDate,
  });

  const events = await tx.employeeAttendanceEvent.findMany({
    where: {
      schoolId: params.schoolId,
      employeeId: params.employeeId,
      attendanceDate: dateObj,
    },
    orderBy: { serverRecordedAt: "asc" },
  });

  const holidays = await getHolidayDatesInRangeInTx(tx, params.schoolId, {
    branchId: params.branchId,
    startDate: params.attendanceDate,
    endDate: params.attendanceDate,
  });
  const weekday = dateObj.getUTCDay();
  const isHolidayOrWeeklyOff = holidays.has(params.attendanceDate)
    ? "HOLIDAY"
    : !(rule.workingWeekdays ?? [1, 2, 3, 4, 5]).includes(weekday)
      ? "WEEKLY_OFF"
      : null;

  const approvedLeave = await tx.leaveApplication.findFirst({
    where: {
      schoolId: params.schoolId,
      applicantKind: "EMPLOYEE",
      employeeId: params.employeeId,
      status: "APPROVED",
      startDate: { lte: dateObj },
      endDate: { gte: dateObj },
    },
    include: { leaveType: { select: { isPaid: true } } },
  });

  const approvedLeaveStatus = approvedLeave
    ? approvedLeave.unitDuration !== "FULL_DAY"
      ? "HALF_DAY_LEAVE"
      : approvedLeave.leaveType.isPaid
        ? "PAID_LEAVE"
        : "UNPAID_LEAVE"
    : null;

  const summary = calculateEmployeeShiftSummary({
    attendanceDate: params.attendanceDate,
    shift: rule,
    policy,
    events: events.map((e) => ({
      id: e.id,
      eventType: e.eventType as EmployeePunchEventType,
      occurredAt: (e.deviceRecordedAt ?? e.serverRecordedAt).toISOString(),
      source: e.source as AttendanceEventSource,
    })),
    approvedLeaveStatus,
    isHolidayOrWeeklyOff,
  });

  const existing = await tx.employeeDailyAttendance.findFirst({
    where: {
      schoolId: params.schoolId,
      employeeId: params.employeeId,
      attendanceDate: dateObj,
    },
    select: { id: true, approvedOvertimeMinutes: true, remarks: true },
  });

  const data = {
    schoolId: params.schoolId,
    branchId: params.branchId,
    employeeId: params.employeeId,
    attendanceDate: dateObj,
    workShiftId,
    policyId: policy.id ?? null,
    status: summary.status as EmployeeAttendanceStatus,
    firstCheckInAt: summary.firstCheckInAt ? new Date(summary.firstCheckInAt) : null,
    lastCheckOutAt: summary.lastCheckOutAt ? new Date(summary.lastCheckOutAt) : null,
    scheduledMinutes: summary.scheduledMinutes,
    workedMinutes: summary.workedMinutes,
    breakMinutes: summary.breakMinutes,
    lateMinutes: summary.lateMinutes,
    earlyDepartureMinutes: summary.earlyDepartureMinutes,
    approvedOvertimeMinutes: existing?.approvedOvertimeMinutes ?? 0,
    isIncompleteCheckout: summary.isIncompleteCheckout,
    source: params.source as "MANUAL_HR" | "SELF_PORTAL" | "QR_CHALLENGE" | "DEVICE_ADAPTER" | "SIMULATED_DEVICE" | "OFFLINE_SYNC",
  };

  const daily = existing
    ? await tx.employeeDailyAttendance.update({ where: { id: existing.id }, data })
    : await tx.employeeDailyAttendance.create({ data });

  return { daily, summary, eventsCount: events.length };
}

export async function listEmployeeWorkShifts(branchId?: string | null) {
  return runAttendanceTransaction(
    ["attendance.view", "attendance.manage_shifts"],
    async (tx, scope) => {
      const allowed = getAllowedAttendanceBranchFilterList(scope, branchId);
      return tx.employeeWorkShift.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(allowed ? { branchId: { in: allowed } } : {}),
        },
        orderBy: [{ name: "asc" }],
      });
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: branchId },
  );
}

export async function createEmployeeWorkShift(rawInput: unknown) {
  const input = createEmployeeWorkShiftSchema.parse(rawInput);
  return runAttendanceTransaction(
    "attendance.manage_shifts",
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, input.branchId);
      const startMinute = parseTimeToMinutes(input.startTime);
      const endMinute = parseTimeToMinutes(input.endTime);

      const shift = await tx.employeeWorkShift.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          code: input.code,
          name: input.name,
          startTime: input.startTime,
          endTime: input.endTime,
          startMinute,
          endMinute,
          isOvernight: input.isOvernight || endMinute <= startMinute,
          breakMinutes: input.breakMinutes,
          graceMinutes: input.graceMinutes,
          workingWeekdays: input.workingWeekdays,
          applicableCategories: input.applicableCategories,
          effectiveFrom: input.effectiveFrom ? new Date(`${input.effectiveFrom}T00:00:00.000Z`) : new Date(),
          effectiveTo: input.effectiveTo ? new Date(`${input.effectiveTo}T00:00:00.000Z`) : null,
          isActive: true,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "EMPLOYEE_SHIFT_CREATED",
        entityType: "employee_work_shift",
        entityId: shift.id,
        metadata: { code: shift.code, isOvernight: shift.isOvernight },
      });
      return shift;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function assignEmployeeShift(rawInput: unknown) {
  const input = assignEmployeeShiftSchema.parse(rawInput);
  return runAttendanceTransaction(
    "attendance.manage_shifts",
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, input.branchId);
      const fromDt = new Date(`${input.effectiveFrom}T00:00:00.000Z`);
      const toDt = input.effectiveTo ? new Date(`${input.effectiveTo}T00:00:00.000Z`) : null;

      const overlapping = await tx.employeeShiftAssignment.findFirst({
        where: {
          schoolId: scope.schoolId,
          employeeId: input.employeeId,
          isActive: true,
          ...(toDt ? { effectiveFrom: { lte: toDt } } : {}),
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: fromDt } }],
        },
        select: { id: true, assignmentKind: true },
      });

      if (overlapping && overlapping.assignmentKind === input.assignmentKind) {
        throw new AttendanceServiceError(
          "An overlapping active shift assignment already exists for this employee in the requested effective date window.",
          409,
          "SHIFT_ASSIGNMENT_OVERLAP",
        );
      }

      const assignment = await tx.employeeShiftAssignment.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          employeeId: input.employeeId,
          workShiftId: input.workShiftId,
          assignmentKind: input.assignmentKind,
          effectiveFrom: fromDt,
          effectiveTo: toDt,
          isActive: true,
          createdByUserId: scope.actorId,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "EMPLOYEE_SHIFT_ASSIGNED",
        entityType: "employee_shift_assignment",
        entityId: assignment.id,
        metadata: { assignmentKind: assignment.assignmentKind },
      });
      return assignment;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function recordEmployeePunch(rawInput: unknown) {
  const input = recordEmployeePunchSchema.parse(rawInput);
  const result = await runAttendanceTransaction(
    ["attendance.mark", "hr.manage"],
    async (tx, scope) => {
      if (!scope.hasStaffSchoolOrBranchAccess) {
        if (!scope.employeeId || scope.employeeId !== input.employeeId) {
          throw new AttendanceServiceError(
            "You may only record self-service attendance punches for your own employee profile.",
            403,
            "FORBIDDEN",
          );
        }
        if (input.source !== "SELF_PORTAL" && input.source !== "QR_CHALLENGE") {
          throw new AttendanceServiceError(
            "Self-service employee punches must use SELF_PORTAL or QR_CHALLENGE source.",
            403,
            "FORBIDDEN",
          );
        }
      }
      assertAttendanceBranchAuthorized(scope, input.branchId);
      await ensureAttendanceMonthUnlocked(tx, scope.schoolId, input.branchId, input.attendanceDate);

      const employee = await tx.employee.findFirst({
        where: { schoolId: scope.schoolId, id: input.employeeId },
        select: { id: true, employeeCode: true, currentBranchId: true, status: true },
      });
      if (!employee) {
        throw new AttendanceServiceError("Employee not found.", 404, "EMPLOYEE_NOT_FOUND");
      }

      const existingEvent = await tx.employeeAttendanceEvent.findFirst({
        where: {
          schoolId: scope.schoolId,
          source: input.source,
          sourceEventId: input.sourceEventId,
        },
      });
      if (existingEvent) {
        const currentDaily = await tx.employeeDailyAttendance.findFirst({
          where: {
            schoolId: scope.schoolId,
            employeeId: input.employeeId,
            attendanceDate: new Date(`${input.attendanceDate}T00:00:00.000Z`),
          },
        });
        return { deduplicated: true, event: existingEvent, daily: currentDaily };
      }

      const event = await tx.employeeAttendanceEvent.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          employeeId: input.employeeId,
          eventType: input.eventType,
          attendanceDate: new Date(`${input.attendanceDate}T00:00:00.000Z`),
          deviceRecordedAt: input.deviceRecordedAt ? new Date(input.deviceRecordedAt) : null,
          source: input.source,
          sourceEventId: input.sourceEventId,
          recordedByUserId: scope.actorId,
          notes: input.notes ?? null,
        },
      });

      const computed = await recomputeEmployeeDailySummaryInTx(tx, {
        schoolId: scope.schoolId,
        branchId: input.branchId,
        employeeId: input.employeeId,
        attendanceDate: input.attendanceDate,
        source: input.source,
      });

      await recordAttendanceAudit(tx, scope, {
        action: "EMPLOYEE_PUNCH_RECORDED",
        entityType: "employee_attendance_event",
        entityId: event.id,
        metadata: {
          eventType: event.eventType,
          source: event.source,
          attendanceDate: input.attendanceDate,
          isIncompleteCheckout: computed.summary.isIncompleteCheckout,
        },
      });

      return { deduplicated: false, event, daily: computed.daily, summary: computed.summary };
    },
    { requestedBranchId: input.branchId, requireFeatureKey: "attendance", allowEmployeeSelfAccess: true },
  );

  await invalidateAttendanceWorkspaceCaches(result.event.schoolId);
  return result;
}

/** Count all absent teachers, independently of the employee register's UI pagination. */
export async function listAbsentTeachersForDay(params: { branchId?: string; attendanceDate: string }) {
  return runAttendanceTransaction(
    "attendance.view",
    async (tx, scope) => {
      const allowed = getAllowedAttendanceBranchFilterList(scope, params.branchId);
      const records = await tx.employeeDailyAttendance.findMany({
        where: {
          schoolId: scope.schoolId,
          attendanceDate: new Date(`${params.attendanceDate}T00:00:00.000Z`),
          status: { in: ["ABSENT", "PAID_LEAVE", "UNPAID_LEAVE"] },
          ...(allowed ? { branchId: { in: allowed } } : {}),
          employee: { is: {
            schoolId: scope.schoolId,
            isTeacher: true,
            status: { in: ["ACTIVE", "ON_LEAVE", "ONBOARDING"] },
            ...(allowed ? { currentBranchId: { in: allowed } } : {}),
          } },
        },
        select: { employeeId: true, status: true, employee: { select: { displayName: true } } },
        orderBy: [{ employee: { displayName: "asc" } }, { employeeId: "asc" }],
      });
      return records.map(({ employeeId, status, employee }) => ({
        employeeId, status, displayName: employee.displayName,
      }));
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: params.branchId },
  );
}

export async function listEmployeeAttendanceRegister(params?: {
  branchId?: string | null;
  attendanceDate?: string;
  employeeId?: string | null;
  page?: number;
  pageSize?: number;
}) {
  return runAttendanceTransaction(
    ["attendance.view", "hr.view"],
    async (tx, scope) => {
      const allowed = getAllowedAttendanceBranchFilterList(scope, params?.branchId);
      const targetDate = params?.attendanceDate ?? getCurrentSchoolDateIso(scope.timezone);
      const dateObj = new Date(`${targetDate}T00:00:00.000Z`);
      const requestedPage = Number.isSafeInteger(params?.page) ? Number(params?.page) : 0;
      const requestedPageSize = Number.isSafeInteger(params?.pageSize)
        ? Number(params?.pageSize)
        : 50;
      const requestedPageIndex = Math.max(0, requestedPage);
      const pageSize = Math.min(Math.max(requestedPageSize, 1), 100);
      const employeeWhere: Prisma.EmployeeWhereInput = {
        schoolId: scope.schoolId,
        status: { in: ["ACTIVE", "ON_LEAVE", "ONBOARDING"] },
        ...(params?.employeeId ? { id: params.employeeId } : {}),
        ...(allowed ? { currentBranchId: { in: allowed } } : {}),
      };

      const totalEmployees = await tx.employee.count({ where: employeeWhere });
      const page = Math.min(
        requestedPageIndex,
        Math.max(0, Math.ceil(totalEmployees / pageSize) - 1),
      );
      const [employees, attendanceByStatus, incompleteCheckoutCount] = await Promise.all([
        tx.employee.findMany({
          where: employeeWhere,
          select: {
            id: true,
            employeeCode: true,
            displayName: true,
            categoryKey: true,
            isTeacher: true,
            currentBranchId: true,
            currentDepartment: { select: { name: true } },
          },
          orderBy: [{ displayName: "asc" }, { id: "asc" }],
          skip: page * pageSize,
          take: pageSize,
        }),
        tx.employeeDailyAttendance.groupBy({
          by: ["status"],
          where: {
            schoolId: scope.schoolId,
            attendanceDate: dateObj,
            employee: { is: employeeWhere },
          },
          _count: { _all: true },
        }),
        tx.employeeDailyAttendance.count({
          where: {
            schoolId: scope.schoolId,
            attendanceDate: dateObj,
            isIncompleteCheckout: true,
            employee: { is: employeeWhere },
          },
        }),
      ]);

      const dailies = await tx.employeeDailyAttendance.findMany({
        where: {
          schoolId: scope.schoolId,
          attendanceDate: dateObj,
          employeeId: { in: employees.map((e) => e.id) },
        },
      });
      const dailyMap = new Map(dailies.map((d) => [d.employeeId, d]));

      const rows = employees.map((e) => {
        const d = dailyMap.get(e.id);
        return {
          employeeId: e.id,
          employeeCode: e.employeeCode,
          displayName: e.displayName,
          categoryKey: e.categoryKey,
          isTeacher: e.isTeacher,
          departmentName: e.currentDepartment?.name ?? null,
          branchId: e.currentBranchId,
          dailyRecordId: d?.id ?? null,
          attendanceDate: targetDate,
          status: d?.status ?? "NOT_MARKED",
          firstCheckInAt: d?.firstCheckInAt ?? null,
          lastCheckOutAt: d?.lastCheckOutAt ?? null,
          checkInTime: d?.firstCheckInAt?.toISOString() ?? null,
          checkOutTime: d?.lastCheckOutAt?.toISOString() ?? null,
          scheduledMinutes: d?.scheduledMinutes ?? 0,
          workedMinutes: d?.workedMinutes ?? 0,
          workingMinutes: d?.workedMinutes ?? 0,
          lateMinutes: d?.lateMinutes ?? 0,
          earlyDepartureMinutes: d?.earlyDepartureMinutes ?? 0,
          approvedOvertimeMinutes: d?.approvedOvertimeMinutes ?? 0,
          isIncompleteCheckout: d?.isIncompleteCheckout ?? false,
          isFinalized: d?.isFinalized ?? false,
          isLocked: d?.isLocked ?? false,
        };
      });

      const statusCounts = new Map(
        attendanceByStatus.map((item) => [item.status, item._count._all]),
      );
      const recordedEmployeeCount = attendanceByStatus.reduce(
        (total, item) => total + item._count._all,
        0,
      );
      const presentCount =
        (statusCounts.get("PRESENT") ?? 0) + (statusCounts.get("LATE") ?? 0);
      const leaveCount =
        (statusCounts.get("PAID_LEAVE") ?? 0) + (statusCounts.get("UNPAID_LEAVE") ?? 0);

      return {
        attendanceDate: targetDate,
        page,
        pageSize,
        totalEmployees,
        summary: {
          presentCount,
          lateCount: statusCounts.get("LATE") ?? 0,
          absentCount: statusCounts.get("ABSENT") ?? 0,
          leaveCount,
          notMarkedCount: Math.max(0, totalEmployees - recordedEmployeeCount),
          incompleteCheckoutCount,
        },
        incompleteCheckoutCount,
        rows,
      };
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: params?.branchId },
  );
}

export async function listAttendanceCorrectionRequests(params?: { branchId?: string | null; status?: string | null }) {
  return runAttendanceTransaction(
    ["attendance.view", "attendance.correct", "attendance.approve"],
    async (tx, scope) => {
      if (scope.accessMode === "SELF_STUDENT") {
        if (!scope.selfStudentId) return [];
        const ownDaily = await tx.studentDailyAttendance.findMany({
          where: { schoolId: scope.schoolId, studentId: scope.selfStudentId },
          select: { id: true },
          take: 400,
        });
        const ownIds = ownDaily.map((d) => d.id);
        return tx.attendanceCorrectionRequest.findMany({
          where: {
            schoolId: scope.schoolId,
            targetDomain: "STUDENT_DAILY",
            OR: [
              ...(ownIds.length > 0 ? [{ targetRecordId: { in: ownIds } }] : []),
              { requestedByUserId: scope.actorId },
            ],
            ...(params?.status ? { status: params.status as "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" } : {}),
          },
          orderBy: [{ createdAt: "desc" }],
          take: 100,
        });
      }
      if (!scope.hasStaffSchoolOrBranchAccess) {
        return tx.attendanceCorrectionRequest.findMany({
          where: {
            schoolId: scope.schoolId,
            requestedByUserId: scope.actorId,
            ...(params?.status
              ? { status: params.status as "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" }
              : {}),
          },
          orderBy: [{ createdAt: "desc" }],
          take: 100,
        });
      }
      const allowed = getAllowedAttendanceBranchFilterList(scope, params?.branchId);
      return tx.attendanceCorrectionRequest.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(allowed ? { branchId: { in: allowed } } : {}),
          ...(params?.status ? { status: params.status as "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" } : {}),
        },
        orderBy: [{ createdAt: "desc" }],
        take: 100,
      });
    },
    {
      allowSuspendedSchoolReadOnly: true,
      requestedBranchId: params?.branchId,
      allowSelfStudentAccess: true,
      allowTeacherAssignedScope: true,
      allowEmployeeSelfAccess: true,
    },
  );
}

export async function createAttendanceCorrectionRequest(rawInput: unknown) {
  const input = createAttendanceCorrectionSchema.parse(rawInput);
  return runAttendanceTransaction(
    ["attendance.correct", "attendance.mark"],
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, input.branchId);
      await ensureAttendanceMonthUnlocked(tx, scope.schoolId, input.branchId, input.attendanceDate);

      const targetDateObj = new Date(`${input.attendanceDate}T00:00:00.000Z`);
      if (
        Number.isNaN(targetDateObj.getTime()) ||
        targetDateObj.toISOString().slice(0, 10) !== input.attendanceDate
      ) {
        throw new AttendanceServiceError("Invalid attendance date.", 400, "INVALID_DATE");
      }

      const duplicatePending = await tx.attendanceCorrectionRequest.findFirst({
        where: {
          schoolId: scope.schoolId,
          targetDomain: input.targetDomain,
          targetRecordId: input.targetRecordId,
          attendanceDate: targetDateObj,
          status: "PENDING",
        },
        select: { id: true },
      });
      if (duplicatePending) {
        throw new AttendanceServiceError(
          "A pending correction request already exists for this record and date.",
          409,
          "DUPLICATE_PENDING_CORRECTION",
        );
      }

      let previousStatus = "NOT_MARKED";
      let previousCheckIn: Date | null = null;
      let previousCheckOut: Date | null = null;

      if (input.targetDomain === "STUDENT_DAILY") {
        if (!scope.hasStaffSchoolOrBranchAccess && !scope.permissions.has("attendance.correct")) {
          throw new AttendanceServiceError("Missing permission for student attendance correction.", 403, "FORBIDDEN");
        }
        const rec = await tx.studentDailyAttendance.findFirst({
          where: { schoolId: scope.schoolId, id: input.targetRecordId },
        });
        if (!rec || rec.branchId !== input.branchId) {
          throw new AttendanceServiceError("Student attendance record not found.", 404, "RECORD_NOT_FOUND");
        }
        if (!scope.hasStaffSchoolOrBranchAccess && !scope.permissions.has("attendance.approve")) {
          const sess = await tx.studentAttendanceSession.findFirst({
            where: { schoolId: scope.schoolId, id: rec.sessionId },
            select: { academicClassId: true, sectionId: true, academicSessionId: true },
          });
          const empLink = await tx.employeeAccountLink.findFirst({
            where: {
              schoolId: scope.schoolId,
              userId: scope.actorId,
              membershipId: scope.actorMembershipId,
              status: "ACTIVE",
            },
            select: { employeeId: true },
          });
          if (!sess || !empLink) {
            throw new AttendanceServiceError("Missing authorized teacher scope for correction.", 403, "FORBIDDEN");
          }
          const [secMatch, clsTeach, subjAssign] = await Promise.all([
            sess.sectionId
              ? tx.classSection.findFirst({
                  where: {
                    schoolId: scope.schoolId,
                    id: sess.sectionId,
                    OR: [
                      { classTeacherEmployeeId: empLink.employeeId },
                      { assistantClassTeacherEmployeeId: empLink.employeeId },
                    ],
                  },
                  select: { id: true },
                })
              : null,
            sess.sectionId
              ? tx.classTeacherAssignment.findFirst({
                  where: {
                    schoolId: scope.schoolId,
                    employeeId: empLink.employeeId,
                    sectionId: sess.sectionId,
                    academicSessionId: sess.academicSessionId,
                    isActive: true,
                  },
                  select: { id: true },
                })
              : null,
            tx.teacherAcademicAssignment.findFirst({
              where: {
                schoolId: scope.schoolId,
                employeeId: empLink.employeeId,
                academicClassId: sess.academicClassId,
                academicSessionId: sess.academicSessionId,
                ...(sess.sectionId ? { sectionId: sess.sectionId } : {}),
                status: "ACTIVE",
              },
              select: { id: true },
            }),
          ]);
          if (!secMatch && !clsTeach && !subjAssign) {
            throw new AttendanceServiceError(
              "You may only request corrections for your assigned classes or homeroom sections.",
              403,
              "TEACHER_CLASS_FORBIDDEN",
            );
          }
        }
        previousStatus = rec.status;
      } else if (input.targetDomain === "STUDENT_PERIOD") {
        if (!scope.hasStaffSchoolOrBranchAccess && !scope.permissions.has("attendance.correct")) {
          throw new AttendanceServiceError("Missing permission for period attendance correction.", 403, "FORBIDDEN");
        }
        const rec = await tx.studentPeriodAttendance.findFirst({
          where: { schoolId: scope.schoolId, id: input.targetRecordId },
        });
        if (!rec || rec.branchId !== input.branchId) {
          throw new AttendanceServiceError("Student period attendance record not found.", 404, "RECORD_NOT_FOUND");
        }
        if (!scope.hasStaffSchoolOrBranchAccess && !scope.permissions.has("attendance.approve")) {
          const empLink = await tx.employeeAccountLink.findFirst({
            where: {
              schoolId: scope.schoolId,
              userId: scope.actorId,
              membershipId: scope.actorMembershipId,
              status: "ACTIVE",
            },
            select: { employeeId: true },
          });
          const entry = empLink
            ? await tx.timetableEntry.findFirst({
                where: { schoolId: scope.schoolId, id: rec.timetableEntryId },
                select: {
                  academicClassId: true,
                  sectionId: true,
                  primaryTeacherEmployeeId: true,
                  coTeacherEmployeeIds: true,
                },
              })
            : null;
          const coIds = Array.isArray(entry?.coTeacherEmployeeIds)
            ? (entry.coTeacherEmployeeIds as string[])
            : [];
          const allowedByEntry =
            entry &&
            empLink &&
            (entry.primaryTeacherEmployeeId === empLink.employeeId ||
              coIds.includes(empLink.employeeId));
          const allowedAssign =
            entry && empLink
              ? await tx.teacherAcademicAssignment.findFirst({
                  where: {
                    schoolId: scope.schoolId,
                    employeeId: empLink.employeeId,
                    academicClassId: entry.academicClassId,
                    academicSessionId: rec.academicSessionId,
                    ...(entry.sectionId ? { sectionId: entry.sectionId } : {}),
                    status: "ACTIVE",
                  },
                  select: { id: true },
                })
              : null;
          if (!allowedByEntry && !allowedAssign) {
            throw new AttendanceServiceError(
              "You may only request corrections for your assigned period classes.",
              403,
              "TEACHER_CLASS_FORBIDDEN",
            );
          }
        }
        previousStatus = rec.status;
      } else if (input.targetDomain === "EMPLOYEE_DAILY") {
        const rec = await tx.employeeDailyAttendance.findFirst({
          where: { schoolId: scope.schoolId, id: input.targetRecordId },
        });
        if (!rec) throw new AttendanceServiceError("Employee attendance record not found.", 404, "RECORD_NOT_FOUND");
        if (!scope.hasStaffSchoolOrBranchAccess && rec.employeeId !== scope.employeeId) {
          throw new AttendanceServiceError("Employees may only request corrections for their own attendance.", 403, "FORBIDDEN");
        }
        previousStatus = rec.status;
        previousCheckIn = rec.firstCheckInAt;
        previousCheckOut = rec.lastCheckOutAt;
      }

      const policy = await resolveEffectiveAttendancePolicyInTx(tx, scope.schoolId, {
        audience: input.targetDomain === "EMPLOYEE_DAILY" ? "EMPLOYEE" : "STUDENT",
        branchId: input.branchId,
        onDate: input.attendanceDate,
      });

      const targetMs = targetDateObj.getTime();
      const daysDiff = Math.floor((Date.now() - targetMs) / (24 * 60 * 60_000));
      if (daysDiff < -1) {
        throw new AttendanceServiceError(
          "Attendance corrections cannot be requested for future dates.",
          400,
          "FUTURE_DATE_NOT_ALLOWED",
        );
      }
      if (daysDiff > policy.correctionWindowDays) {
        throw new AttendanceServiceError(
          `Correction window of ${policy.correctionWindowDays} days has expired for this date.`,
          409,
          "CORRECTION_WINDOW_EXPIRED",
        );
      }

      const req = await tx.attendanceCorrectionRequest.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          targetDomain: input.targetDomain,
          targetRecordId: input.targetRecordId,
          attendanceDate: new Date(`${input.attendanceDate}T00:00:00.000Z`),
          previousStatus,
          requestedStatus: input.requestedStatus,
          previousCheckIn,
          requestedCheckIn: input.requestedCheckIn ? new Date(input.requestedCheckIn) : null,
          previousCheckOut,
          requestedCheckOut: input.requestedCheckOut ? new Date(input.requestedCheckOut) : null,
          reason: input.reason,
          status: "PENDING",
          requestedByUserId: scope.actorId,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "ATTENDANCE_CORRECTION_REQUESTED",
        entityType: "attendance_correction_request",
        entityId: req.id,
        metadata: { targetDomain: req.targetDomain, attendanceDate: input.attendanceDate },
      });
      return req;
    },
    { requestedBranchId: input.branchId, allowTeacherAssignedScope: true, allowEmployeeSelfAccess: true },
  );
}

export async function decideAttendanceCorrectionRequest(
  correctionId: string,
  decision: { action: "APPROVE" | "REJECT"; reviewNotes?: string },
) {
  const res = await runAttendanceTransaction("attendance.approve", async (tx, scope) => {
    const req = await tx.attendanceCorrectionRequest.findFirst({
      where: { schoolId: scope.schoolId, id: correctionId },
    });
    if (!req) {
      throw new AttendanceServiceError("Correction request not found.", 404, "CORRECTION_NOT_FOUND");
    }
    assertAttendanceBranchAuthorized(scope, req.branchId);
    if (req.status !== "PENDING") {
      throw new AttendanceServiceError("Correction request has already been decided.", 409, "ALREADY_DECIDED");
    }

    const isoDate = req.attendanceDate.toISOString().slice(0, 10);
    await ensureAttendanceMonthUnlocked(tx, scope.schoolId, req.branchId, isoDate);

    if (req.requestedByUserId === scope.actorId && !scope.permissions.has("attendance.manage_policies")) {
      throw new AttendanceServiceError("Self-approval of your own correction request is restricted.", 403, "SELF_APPROVAL_BLOCKED");
    }

    const nextStatus = decision.action === "APPROVE" ? "APPROVED" : "REJECTED";
    const updatedReq = await tx.attendanceCorrectionRequest.update({
      where: { id: req.id },
      data: {
        status: nextStatus,
        reviewedByUserId: scope.actorId,
        reviewedAt: new Date(),
        reviewNotes: decision.reviewNotes ?? null,
      },
    });

    if (decision.action === "APPROVE") {
      // NOTE: Raw EmployeeAttendanceEvent rows remain completely immutable; derived summary is updated cleanly!
      if (req.targetDomain === "STUDENT_DAILY") {
        const updatedRow = await tx.studentDailyAttendance.update({
          where: { id: req.targetRecordId },
          data: {
            status: (req.requestedStatus === "EXCUSED_LEAVE" ? "EXCUSED_ABSENCE" : req.requestedStatus) as StudentAttendanceStatus,
            isLate: req.requestedStatus === "LATE",
            ...(req.requestedStatus !== "LATE" ? { lateMinutes: 0 } : {}),
            remarks: `Approved correction: ${decision.reviewNotes ?? req.reason}`,
          },
        });
        const sessionRows = await tx.studentDailyAttendance.findMany({
          where: { schoolId: scope.schoolId, sessionId: updatedRow.sessionId },
          select: { status: true },
        });
        await tx.studentAttendanceSession.update({
          where: { id: updatedRow.sessionId },
          data: {
            markedCount: sessionRows.filter((sr) => sr.status !== "NOT_MARKED").length,
            updatedAt: new Date(),
          },
        });
      } else if (req.targetDomain === "STUDENT_PERIOD") {
        const updatedRow = await tx.studentPeriodAttendance.update({
          where: { id: req.targetRecordId },
          data: {
            status: (req.requestedStatus === "EXCUSED_LEAVE" ? "EXCUSED_ABSENCE" : req.requestedStatus) as StudentAttendanceStatus,
            ...(req.requestedStatus !== "LATE" ? { lateMinutes: 0 } : {}),
            remarks: `Approved correction: ${decision.reviewNotes ?? req.reason}`,
          },
        });
        const periodRows = await tx.studentPeriodAttendance.findMany({
          where: { schoolId: scope.schoolId, sessionId: updatedRow.sessionId },
          select: { status: true },
        });
        await tx.studentAttendanceSession.update({
          where: { id: updatedRow.sessionId },
          data: {
            markedCount: periodRows.filter((pr) => pr.status !== "NOT_MARKED").length,
            updatedAt: new Date(),
          },
        });
      } else if (req.targetDomain === "EMPLOYEE_DAILY") {
        const rec = await tx.employeeDailyAttendance.findFirst({
          where: { schoolId: scope.schoolId, id: req.targetRecordId },
        });
        if (rec) {
          const checkInAt = req.requestedCheckIn ?? rec.firstCheckInAt;
          const checkOutAt = req.requestedCheckOut ?? rec.lastCheckOutAt;
          const workedMinutes =
            checkInAt && checkOutAt && checkOutAt.getTime() > checkInAt.getTime()
              ? Math.round((checkOutAt.getTime() - checkInAt.getTime()) / 60_000)
              : rec.workedMinutes;
          await tx.employeeDailyAttendance.update({
            where: { id: rec.id },
            data: {
              status: req.requestedStatus as EmployeeAttendanceStatus,
              firstCheckInAt: checkInAt,
              lastCheckOutAt: checkOutAt,
              workedMinutes,
              isIncompleteCheckout: Boolean(checkInAt && !checkOutAt),
              remarks: `Approved correction: ${decision.reviewNotes ?? req.reason}`,
            },
          });
        }
      }
    }

    await recordAttendanceAudit(tx, scope, {
      action: decision.action === "APPROVE" ? "ATTENDANCE_CORRECTION_APPROVED" : "ATTENDANCE_CORRECTION_REJECTED",
      entityType: "attendance_correction_request",
      entityId: updatedReq.id,
      metadata: { targetDomain: updatedReq.targetDomain, attendanceDate: isoDate },
    });

    return updatedReq;
  });

  await invalidateAttendanceWorkspaceCaches(res.schoolId);
  return res;
}

export async function listAttendanceDevices(branchId?: string | null) {
  return runAttendanceTransaction(
    "attendance.manage_devices",
    async (tx, scope) => {
      const allowed = getAllowedAttendanceBranchFilterList(scope, branchId);
      const devices = await tx.attendanceDevice.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(allowed ? { branchId: { in: allowed } } : {}),
        },
        select: {
          id: true,
          branchId: true,
          deviceCode: true,
          name: true,
          deviceType: true,
          isSimulated: true,
          isActive: true,
          lastHeartbeatAt: true,
          revokedAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      });
      return devices;
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: branchId },
  );
}

export async function registerAttendanceDevice(params: {
  branchId: string;
  deviceCode: string;
  name: string;
  deviceType?: string;
  isSimulated?: boolean;
}) {
  if (params.isSimulated && process.env.NODE_ENV === "production") {
    throw new AttendanceServiceError(
      "Simulated attendance devices cannot be registered in production.",
      403,
      "SIMULATED_DEVICE_PRODUCTION_BLOCKED",
    );
  }
  return runAttendanceTransaction(
    "attendance.manage_devices",
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, params.branchId);
      const rawApiKey = `ark_dev_${randomBytes(24).toString("hex")}`;
      const apiKeyHash = hashDeviceApiKey(rawApiKey);
      const device = await tx.attendanceDevice.create({
        data: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          deviceCode: params.deviceCode.trim(),
          name: params.name.trim(),
          deviceType: params.deviceType ?? (params.isSimulated ? "SIMULATOR" : "GATEWAY"),
          apiKeyHash,
          isSimulated: Boolean(params.isSimulated),
          isActive: true,
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "ATTENDANCE_DEVICE_REGISTERED",
        entityType: "attendance_device",
        entityId: device.id,
        metadata: { deviceCode: device.deviceCode, isSimulated: device.isSimulated },
      });

      return {
        device: {
          id: device.id,
          deviceCode: device.deviceCode,
          name: device.name,
          isSimulated: device.isSimulated,
          isActive: device.isActive,
        },
        oneTimeApiKey: rawApiKey,
      };
    },
    { requestedBranchId: params.branchId },
  );
}

export async function revokeAttendanceDevice(deviceId: string) {
  return runAttendanceTransaction("attendance.manage_devices", async (tx, scope) => {
    const existing = await tx.attendanceDevice.findFirst({
      where: { schoolId: scope.schoolId, id: deviceId },
      select: { id: true, branchId: true, deviceCode: true },
    });
    if (!existing) throw new AttendanceServiceError("Attendance device not found.", 404, "DEVICE_NOT_FOUND");
    assertAttendanceBranchAuthorized(scope, existing.branchId);

    const updated = await tx.attendanceDevice.update({
      where: { id: existing.id },
      data: { isActive: false, revokedAt: new Date() },
    });

    await recordAttendanceAudit(tx, scope, {
      action: "ATTENDANCE_DEVICE_REVOKED",
      entityType: "attendance_device",
      entityId: updated.id,
      metadata: { deviceCode: updated.deviceCode },
    });
    return updated;
  });
}

export async function ingestAttendanceDeviceEvent(params: {
  schoolId: string;
  deviceCode: string;
  rawApiKey: string;
  payload: unknown;
}) {
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: params.schoolId, actorId: undefined, actorMembershipId: undefined },
    async (tx) => {
      const device = await tx.attendanceDevice.findFirst({
        where: { schoolId: params.schoolId, deviceCode: params.deviceCode },
      });
      if (!device || !device.isActive || device.revokedAt) {
        throw new AttendanceServiceError("Attendance device is revoked or inactive.", 403, "DEVICE_REVOKED");
      }
      if (!verifyDeviceApiKey(params.rawApiKey, device.apiKeyHash)) {
        throw new AttendanceServiceError("Invalid attendance device credential.", 401, "DEVICE_UNAUTHORIZED");
      }
      if (device.isSimulated && process.env.NODE_ENV === "production") {
        throw new AttendanceServiceError("Simulated device ingestion disabled in production.", 403, "SIMULATED_DEVICE_BLOCKED");
      }

      const adapter = new SimulatedDevAttendanceDeviceAdapter(device.deviceCode);
      const verified = await adapter.verifyEvent(params.payload);
      const normalized = adapter.normalizeEvent(params.payload);

      const attendanceDate = normalized.occurredAt.slice(0, 10);
      await ensureAttendanceMonthUnlocked(tx, params.schoolId, device.branchId, attendanceDate);

      const employee = await tx.employee.findFirst({
        where: { schoolId: params.schoolId, employeeCode: verified.employeeCode },
        select: { id: true, employeeCode: true },
      });
      if (!employee) {
        throw new AttendanceServiceError("Employee code not found for tenant.", 404, "EMPLOYEE_NOT_FOUND");
      }

      const source = device.isSimulated ? "SIMULATED_DEVICE" : "DEVICE_ADAPTER";
      const dup = await tx.employeeAttendanceEvent.findFirst({
        where: { schoolId: params.schoolId, source, sourceEventId: verified.sourceEventId },
        select: { id: true },
      });
      if (dup) {
        return { deduplicated: true, eventId: dup.id };
      }

      const evt = await tx.employeeAttendanceEvent.create({
        data: {
          schoolId: params.schoolId,
          branchId: device.branchId,
          employeeId: employee.id,
          eventType: verified.eventType,
          attendanceDate: new Date(`${attendanceDate}T00:00:00.000Z`),
          deviceRecordedAt: new Date(verified.deviceRecordedAt),
          source,
          sourceEventId: verified.sourceEventId,
          deviceId: device.id,
          verificationStatus: device.isSimulated ? "SIMULATED" : "VERIFIED",
        },
      });

      await tx.attendanceDevice.update({
        where: { id: device.id },
        data: { lastHeartbeatAt: new Date() },
      });

      await recomputeEmployeeDailySummaryInTx(tx, {
        schoolId: params.schoolId,
        branchId: device.branchId,
        employeeId: employee.id,
        attendanceDate,
        source,
      });

      return { deduplicated: false, eventId: evt.id, isSimulated: device.isSimulated };
    },
  );
}

export async function finalizeMonthlyEmployeeAttendance(rawInput: unknown) {
  const input = finalizeMonthlyAttendanceSchema.parse(rawInput);
  const out = await runAttendanceTransaction(
    "attendance.finalize",
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, input.branchId);
      const [y, m] = input.yearMonth.split("-").map(Number);
      const periodStart = new Date(Date.UTC(y!, m! - 1, 1));
      const periodEnd = new Date(Date.UTC(y!, m!, 0));

      const existingLock = await tx.attendanceLockPeriod.findFirst({
        where: { schoolId: scope.schoolId, branchId: input.branchId, yearMonth: input.yearMonth },
      });
      if (existingLock && (existingLock.status === "FINALIZED" || existingLock.status === "LOCKED")) {
        throw new AttendanceServiceError("Monthly attendance period is already finalized.", 409, "ALREADY_FINALIZED");
      }

      const employees = await tx.employee.findMany({
        where: { schoolId: scope.schoolId, currentBranchId: input.branchId, status: { in: ["ACTIVE", "ON_LEAVE"] } },
        select: { id: true, employeeCode: true },
      });

      const dailies = await tx.employeeDailyAttendance.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          attendanceDate: { gte: periodStart, lte: periodEnd },
        },
      });

      const pendingCorrections = await tx.attendanceCorrectionRequest.count({
        where: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          status: "PENDING",
          attendanceDate: { gte: periodStart, lte: periodEnd },
        },
      });

      const incompleteCount = dailies.filter((d) => d.isIncompleteCheckout).length;
      const unresolvedExceptionsCount = incompleteCount + pendingCorrections;

      if (unresolvedExceptionsCount > 0 && !input.allowWithExceptions) {
        throw new AttendanceServiceError(
          `Cannot finalize month ${input.yearMonth}: ${unresolvedExceptionsCount} unresolved exception(s) (incomplete checkouts or pending corrections).`,
          409,
          "UNRESOLVED_ATTENDANCE_EXCEPTIONS",
          { incompleteCount, pendingCorrections },
        );
      }

      const lockPeriod = existingLock
        ? await tx.attendanceLockPeriod.update({
            where: { id: existingLock.id },
            data: {
              status: "FINALIZED",
              totalEligibleEmployees: employees.length,
              unresolvedExceptionsCount,
              lockedByUserId: scope.actorId,
              lockedAt: new Date(),
            },
          })
        : await tx.attendanceLockPeriod.create({
            data: {
              schoolId: scope.schoolId,
              branchId: input.branchId,
              yearMonth: input.yearMonth,
              periodStart,
              periodEnd,
              status: "FINALIZED",
              totalEligibleEmployees: employees.length,
              unresolvedExceptionsCount,
              lockedByUserId: scope.actorId,
            },
          });

      await tx.employeeDailyAttendance.updateMany({
        where: {
          schoolId: scope.schoolId,
          branchId: input.branchId,
          attendanceDate: { gte: periodStart, lte: periodEnd },
        },
        data: { isFinalized: true, isLocked: true },
      });

      const snapshotsCreated = [];
      for (const emp of employees) {
        const empRows = dailies.filter((d) => d.employeeId === emp.id);
        let presentDaysHundredths = 0;
        let paidLeaveHundredths = 0;
        let unpaidLeaveHundredths = 0;
        let halfDaysHundredths = 0;
        let weeklyOffDays = 0;
        let holidayDays = 0;
        let approvedOvertimeMinutes = 0;

        for (const r of empRows) {
          approvedOvertimeMinutes += r.approvedOvertimeMinutes;
          if (r.status === "PRESENT" || r.status === "LATE" || r.status === "ON_DUTY") presentDaysHundredths += 100;
          else if (r.status === "HALF_DAY") {
            presentDaysHundredths += 50;
            halfDaysHundredths += 100;
          } else if (r.status === "PAID_LEAVE") paidLeaveHundredths += 100;
          else if (r.status === "UNPAID_LEAVE") unpaidLeaveHundredths += 100;
          else if (r.status === "WEEKLY_OFF") weeklyOffDays += 1;
          else if (r.status === "HOLIDAY") holidayDays += 1;
        }

        const existingSnapCount = await tx.payrollAttendanceSnapshot.count({
          where: { schoolId: scope.schoolId, lockPeriodId: lockPeriod.id, employeeId: emp.id },
        });

        const payload = {
          yearMonth: input.yearMonth,
          employeeId: emp.id,
          presentDaysHundredths,
          paidLeaveHundredths,
          unpaidLeaveHundredths,
          halfDaysHundredths,
          weeklyOffDays,
          holidayDays,
          approvedOvertimeMinutes,
        };
        const snapshotHash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");

        const snap = await tx.payrollAttendanceSnapshot.create({
          data: {
            schoolId: scope.schoolId,
            lockPeriodId: lockPeriod.id,
            branchId: input.branchId,
            employeeId: emp.id,
            yearMonth: input.yearMonth,
            scheduledWorkingDays: empRows.filter((r) => r.scheduledMinutes > 0).length,
            presentDaysHundredths,
            paidLeaveHundredths,
            unpaidLeaveHundredths,
            halfDaysHundredths,
            weeklyOffDays,
            holidayDays,
            approvedOvertimeMinutes,
            unresolvedExceptionsCount: empRows.filter((r) => dIsIncomplete(r)).length,
            snapshotVersion: existingSnapCount + 1,
            snapshotHash,
          },
        });
        snapshotsCreated.push(snap);
      }

      await recordAttendanceAudit(tx, scope, {
        action: "MONTHLY_ATTENDANCE_FINALIZED_FOR_PAYROLL",
        entityType: "attendance_lock_period",
        entityId: lockPeriod.id,
        metadata: { yearMonth: input.yearMonth, snapshots: snapshotsCreated.length, unresolvedExceptionsCount },
      });

      return { lockPeriod, snapshotsCreatedCount: snapshotsCreated.length, snapshots: snapshotsCreated };
    },
    { requestedBranchId: input.branchId },
  );

  await invalidateAttendanceWorkspaceCaches(out.lockPeriod.schoolId);
  return out;
}

function dIsIncomplete(row: { isIncompleteCheckout: boolean }): boolean {
  return row.isIncompleteCheckout;
}

export async function reopenAttendanceLockPeriod(lockPeriodId: string, params: { reason: string }) {
  if (!params.reason || params.reason.trim().length < 5) {
    throw new AttendanceServiceError("A detailed justification reason is required to reopen locked attendance.", 400, "REASON_REQUIRED");
  }
  const out = await runAttendanceTransaction("attendance.reopen", async (tx, scope) => {
    const lock = await tx.attendanceLockPeriod.findFirst({
      where: { schoolId: scope.schoolId, id: lockPeriodId },
    });
    if (!lock) throw new AttendanceServiceError("Attendance lock period not found.", 404, "LOCK_PERIOD_NOT_FOUND");
    assertAttendanceBranchAuthorized(scope, lock.branchId);

    const updated = await tx.attendanceLockPeriod.update({
      where: { id: lock.id },
      data: {
        status: "DRAFT",
        reopenedByUserId: scope.actorId,
        reopenedAt: new Date(),
        reopenedReason: params.reason.trim(),
      },
    });

    await tx.employeeDailyAttendance.updateMany({
      where: {
        schoolId: scope.schoolId,
        branchId: lock.branchId,
        attendanceDate: { gte: lock.periodStart, lte: lock.periodEnd },
      },
      data: { isLocked: false },
    });

    await recordAttendanceAudit(tx, scope, {
      action: "MONTHLY_ATTENDANCE_PERIOD_REOPENED",
      entityType: "attendance_lock_period",
      entityId: updated.id,
      metadata: { yearMonth: updated.yearMonth, reasonLength: params.reason.trim().length },
    });
    return updated;
  });

  await invalidateAttendanceWorkspaceCaches(out.schoolId);
  return out;
}

export async function generateAttendanceReportExport(params: {
  branchId: string;
  yearMonth: string;
  reportKind: "EMPLOYEE_REGISTER" | "CLASS_REGISTER" | "FINALIZED_PAYROLL_STATEMENT";
  format: "pdf" | "csv" | "xlsx";
}) {
  return runAttendanceTransaction(
    "attendance.export",
    async (tx, scope) => {
      assertAttendanceBranchAuthorized(scope, params.branchId);
      const branch = await tx.branch.findFirst({
        where: { schoolId: scope.schoolId, id: params.branchId },
        select: { name: true, school: { select: { name: true } } },
      });

      const [y, m] = params.yearMonth.split("-").map(Number);
      const startDt = new Date(Date.UTC(y!, m! - 1, 1));
      const endDt = new Date(Date.UTC(y!, m!, 0));

      const dailies = await tx.employeeDailyAttendance.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: params.branchId,
          attendanceDate: { gte: startDt, lte: endDt },
        },
        include: {
          employee: { select: { employeeCode: true, displayName: true } },
        },
        orderBy: [{ attendanceDate: "asc" }],
        take: 300,
      });

      const headers = ["Code", "Name", "Date", "Status", "Worked Minutes", "Remarks"];
      const tabularRows = dailies.map((d) => [
        d.employee.employeeCode,
        d.employee.displayName,
        d.attendanceDate.toISOString().slice(0, 10),
        d.status,
        String(d.workedMinutes),
        d.remarks ?? "",
      ]);

      if (params.format === "csv") {
        const csv = serializeAttendanceExportCsv(headers, tabularRows);
        return {
          fileName: `attendance-${params.yearMonth}.csv`,
          mimeType: "text/csv; charset=utf-8",
          buffer: Buffer.from(csv, "utf8"),
        };
      }
      if (params.format === "xlsx") {
        const xlsx = buildAttendanceExportXlsx("Attendance", headers, tabularRows);
        return {
          fileName: `attendance-${params.yearMonth}.xlsx`,
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          buffer: xlsx,
        };
      }

      const pdf = await generateAttendancePdf({
        schoolName: branch?.school.name ?? "Arclivo School",
        branchName: branch?.name ?? "Branch",
        sessionOrPeriodLabel: params.yearMonth,
        reportTitle: `Attendance Export (${params.yearMonth})`,
        reportKind: params.reportKind,
        policySummary: "Policy-versioned register export",
        reportStatus: dailies.every((d) => d.isFinalized) && dailies.length > 0 ? "FINALIZED" : "PROVISIONAL",
        generatedAt: new Date().toISOString(),
        rows: dailies.map((d) => ({
          identifierCode: d.employee.employeeCode,
          displayName: d.employee.displayName,
          dateOrPeriodLabel: d.attendanceDate.toISOString().slice(0, 10),
          statusLabel: d.status,
          metricsSummary: `${d.workedMinutes} min worked`,
          notes: d.remarks,
        })),
      });

      const fileName = `attendance-${params.yearMonth}-${randomUUID().slice(0, 8)}.pdf`;
      const stored = await writeAttendancePrivateFile(tx, scope.schoolId, "reports", pdf.buffer);

      await tx.fileAsset.create({
        data: {
          id: stored.fileId,
          schoolId: scope.schoolId,
          branchId: params.branchId,
          category: "ATTENDANCE",
          storageKey: stored.storageKey,
          originalFilename: fileName,
          mimeType: "application/pdf",
          sizeBytes: BigInt(pdf.buffer.length),
          checksumSha256: createHash("sha256").update(pdf.buffer).digest("hex"),
          visibility: "PRIVATE",
          lifecycleStatus: "ACTIVE",
        },
      });

      await recordAttendanceAudit(tx, scope, {
        action: "ATTENDANCE_PDF_REPORT_GENERATED",
        entityType: "file_asset",
        entityId: stored.fileId,
        metadata: { yearMonth: params.yearMonth, snapshotHash: pdf.snapshotHash },
      });

      return {
        fileName,
        mimeType: "application/pdf",
        buffer: pdf.buffer,
        snapshotHash: pdf.snapshotHash,
        storageKey: stored.storageKey,
      };
    },
    { requestedBranchId: params.branchId },
  );
}
