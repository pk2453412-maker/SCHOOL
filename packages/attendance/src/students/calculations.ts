import type {
  AttendancePolicyConfig,
  StudentAttendanceRecordForCalc,
  StudentAttendanceStatus,
  StudentPercentageResult,
} from "../types/index";

/**
 * Checks whether a student's enrollment was legally active on a historical attendance date.
 */
export function isStudentEnrolledOnDate(params: {
  enrollmentDate: string;
  completionDate?: string | null;
  targetDate: string;
  studentStatus: string;
}): boolean {
  const { enrollmentDate, completionDate, targetDate, studentStatus } = params;
  if (studentStatus === "PENDING_ADMISSION" || studentStatus === "ARCHIVED") return false;
  if (targetDate < enrollmentDate) return false;
  if (completionDate && targetDate > completionDate) return false;
  return true;
}

/**
 * Computes student attendance percentage from eligible working dates.
 * CRITICAL: Never treats NOT_MARKED as confirmed ABSENT, never counts NOT_REQUIRED holidays,
 * and returns UNAVAILABLE when zero marked denominator exists.
 */
export function calculateStudentAttendancePercentage(
  records: StudentAttendanceRecordForCalc[],
  policy: Pick<
    AttendancePolicyConfig,
    | "presentWeightForLateHundredths"
    | "halfDayWeightHundredths"
    | "countApprovedLeaveAsPresent"
    | "countExcusedAsPresent"
  >,
): StudentPercentageResult {
  const counts = new Map<StudentAttendanceStatus, number>();
  for (const { status } of records) counts.set(status, (counts.get(status) ?? 0) + 1);
  return calculateStudentAttendanceFromCounts(counts, policy);
}

/** The daily dashboard can aggregate by status in SQL without loading each pupil. */
export function calculateStudentAttendanceFromCounts(
  counts: ReadonlyMap<StudentAttendanceStatus, number>,
  policy: Parameters<typeof calculateStudentAttendancePercentage>[1],
): StudentPercentageResult {
  let markedDays = 0;
  let unmarkedDays = 0;
  let presentEquivalentHundredths = 0;

  for (const [status, count] of counts) {
    if (status === "NOT_REQUIRED") continue;
    if (status === "NOT_MARKED") {
      unmarkedDays += count;
      continue;
    }
    markedDays += count;
    switch (status) {
      case "PRESENT":
        presentEquivalentHundredths += count * 100;
        break;
      case "LATE":
        presentEquivalentHundredths += count * policy.presentWeightForLateHundredths;
        break;
      case "HALF_DAY":
        presentEquivalentHundredths += count * policy.halfDayWeightHundredths;
        break;
      case "APPROVED_LEAVE":
        if (policy.countApprovedLeaveAsPresent) presentEquivalentHundredths += count * 100;
        break;
      case "EXCUSED_ABSENCE":
        if (policy.countExcusedAsPresent) presentEquivalentHundredths += count * 100;
        break;
      case "ABSENT":
        break;
    }
  }

  const eligibleDays = markedDays + unmarkedDays;
  if (markedDays === 0) {
    return {
      status: "UNAVAILABLE",
      reason:
        eligibleDays === 0
          ? "No eligible instructional attendance days recorded yet."
          : `${unmarkedDays} instructional day(s) remain UNMARKED.`,
      eligibleDays,
      unmarkedDays,
    };
  }

  const percentage = Math.round((presentEquivalentHundredths / markedDays) * 100) / 100;
  const completenessPercent = eligibleDays > 0 ? Math.round((markedDays / eligibleDays) * 10000) / 100 : 100;

  return {
    status: "AVAILABLE",
    eligibleDays,
    markedDays,
    unmarkedDays,
    presentEquivalentHundredths,
    percentage,
    completenessPercent,
    isProvisional: unmarkedDays > 0,
  };
}

export interface DailyVsPeriodReconciliationDiscrepancy {
  studentId: string;
  attendanceDate: string;
  dailyStatus: StudentAttendanceStatus;
  periodStatuses: StudentAttendanceStatus[];
  reason: string;
}

/**
 * Flags discrepancies between daily class register and conducted period attendance
 * without double counting or silently overwriting submitted evidence.
 */
export function reconcileDailyAndPeriodAttendance(input: {
  attendanceDate: string;
  dailyRows: Array<{ studentId: string; status: StudentAttendanceStatus }>;
  periodRows: Array<{ studentId: string; status: StudentAttendanceStatus }>;
}): DailyVsPeriodReconciliationDiscrepancy[] {
  const periodsByStudent = new Map<string, StudentAttendanceStatus[]>();
  for (const row of input.periodRows) {
    if (row.status === "NOT_MARKED" || row.status === "NOT_REQUIRED") continue;
    const list = periodsByStudent.get(row.studentId) ?? [];
    list.push(row.status);
    periodsByStudent.set(row.studentId, list);
  }

  const discrepancies: DailyVsPeriodReconciliationDiscrepancy[] = [];
  for (const d of input.dailyRows) {
    const periods = periodsByStudent.get(d.studentId) ?? [];
    if (periods.length === 0) continue;

    const attendedPeriod = periods.some((s) => s === "PRESENT" || s === "LATE");
    const missedAllPeriods = periods.every((s) => s === "ABSENT");

    if (d.status === "ABSENT" && attendedPeriod) {
      discrepancies.push({
        studentId: d.studentId,
        attendanceDate: input.attendanceDate,
        dailyStatus: d.status,
        periodStatuses: periods,
        reason: "Student marked ABSENT in daily register but PRESENT/LATE in conducted subject period(s).",
      });
    } else if ((d.status === "PRESENT" || d.status === "LATE") && missedAllPeriods) {
      discrepancies.push({
        studentId: d.studentId,
        attendanceDate: input.attendanceDate,
        dailyStatus: d.status,
        periodStatuses: periods,
        reason: "Student marked PRESENT/LATE in daily register but ABSENT across all recorded periods.",
      });
    }
  }

  return discrepancies;
}
