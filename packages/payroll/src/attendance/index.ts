import type { ProrationBasis } from "../types/index";

export interface FinalizedAttendanceSummaryInput {
  snapshotId: string;
  isFinalized: boolean;
  presentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  holidaysAndWeekends: number;
  scheduledWorkingDays: number;
  calendarDays: number;
  contractualDays?: number;
  unresolvedExceptionsCount: number;
  lateCount?: number;
}

export interface EvaluatedAttendancePayUnits {
  payableUnits: number;
  denominatorUnits: number;
  paidLeaveIncluded: boolean;
  unpaidLeaveDays: number;
  requiresReviewReasons: string[];
}

export function calculateCalendarPayableUnits(input: {
  totalDays: number;
  presentDays: number;
  paidLeaveDays: number;
  holidaysAndWeekends: number;
}): number {
  const sum = input.presentDays + input.paidLeaveDays + input.holidaysAndWeekends;
  return Math.max(0, Math.min(input.totalDays, sum));
}

export function evaluateAttendanceSnapshotForPayroll(
  att: FinalizedAttendanceSummaryInput,
  basis: ProrationBasis = "CALENDAR_DAYS",
): EvaluatedAttendancePayUnits {
  const requiresReviewReasons: string[] = [];
  if (!att.isFinalized) {
    requiresReviewReasons.push("ATTENDANCE_NOT_FINALIZED");
  }
  if (att.unresolvedExceptionsCount > 0) {
    requiresReviewReasons.push("UNRESOLVED_ATTENDANCE_EXCEPTIONS");
  }

  let denominatorUnits = att.calendarDays;
  let payableUnits = calculateCalendarPayableUnits({
    totalDays: att.calendarDays,
    presentDays: att.presentDays,
    paidLeaveDays: att.paidLeaveDays,
    holidaysAndWeekends: att.holidaysAndWeekends,
  });

  if (basis === "SCHEDULED_WORKING_DAYS") {
    denominatorUnits = Math.max(1, att.scheduledWorkingDays);
    payableUnits = Math.max(0, Math.min(denominatorUnits, att.presentDays + att.paidLeaveDays));
  } else if (basis === "FIXED_CONTRACTUAL") {
    denominatorUnits = Math.max(1, att.contractualDays ?? att.scheduledWorkingDays ?? att.calendarDays);
    payableUnits = Math.max(0, denominatorUnits - att.unpaidLeaveDays);
  }

  // Note: late attendance NEVER triggers automatic salary deductions.
  // Also, unpaidLeaveDays are only recorded for audit visibility because payableUnits already excludes unpaid days.
  return {
    payableUnits,
    denominatorUnits,
    paidLeaveIncluded: att.paidLeaveDays > 0,
    unpaidLeaveDays: att.unpaidLeaveDays,
    requiresReviewReasons,
  };
}
