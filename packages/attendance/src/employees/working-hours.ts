import type {
  AttendancePolicyConfig,
  CalculatedEmployeeShiftResult,
  EmployeeAttendanceStatus,
  RawEmployeePunch,
  ShiftScheduleRule,
} from "../types/index";

function computeScheduledBoundsUtc(
  attendanceDateIso: string,
  shift: ShiftScheduleRule,
): { startUtcMs: number; endUtcMs: number; scheduledMinutes: number } {
  const [y, m, d] = attendanceDateIso.split("-").map(Number);
  const baseMidnightMs = Date.UTC(y!, m! - 1, d!);
  const startUtcMs = baseMidnightMs + shift.startMinute * 60_000;
  let endUtcMs = baseMidnightMs + shift.endMinute * 60_000;
  if (shift.isOvernight || shift.endMinute <= shift.startMinute) {
    endUtcMs += 24 * 60 * 60_000;
  }
  const gross = Math.max(0, Math.round((endUtcMs - startUtcMs) / 60_000));
  return {
    startUtcMs,
    endUtcMs,
    scheduledMinutes: Math.max(0, gross - shift.breakMinutes),
  };
}

/**
 * Calculates working hours, overnight boundary spans, break exclusions, late/early deviations,
 * and incomplete check-outs from immutable timestamped raw employee events.
 * NEVER fabricates a missing check-out timestamp.
 */
export function calculateEmployeeShiftSummary(params: {
  attendanceDate: string;
  shift: ShiftScheduleRule;
  policy: Pick<
    AttendancePolicyConfig,
    "lateThresholdMinutes" | "earlyDepartureThresholdMinutes" | "minWorkingMinutes" | "halfDayThresholdMinutes" | "gracePeriodMinutes"
  >;
  events: RawEmployeePunch[];
  approvedLeaveStatus?: "PAID_LEAVE" | "UNPAID_LEAVE" | "HALF_DAY_LEAVE" | null;
  isHolidayOrWeeklyOff?: "HOLIDAY" | "WEEKLY_OFF" | null;
}): CalculatedEmployeeShiftResult {
  const { attendanceDate, shift, policy, events, approvedLeaveStatus, isHolidayOrWeeklyOff } = params;
  const { startUtcMs, endUtcMs, scheduledMinutes } = computeScheduledBoundsUtc(attendanceDate, shift);

  if (events.length === 0) {
    if (isHolidayOrWeeklyOff) {
      return {
        attendanceDate,
        status: isHolidayOrWeeklyOff,
        firstCheckInAt: null,
        lastCheckOutAt: null,
        scheduledMinutes: 0,
        workedMinutes: 0,
        breakMinutes: 0,
        lateMinutes: 0,
        earlyDepartureMinutes: 0,
        extraMinutesRecorded: 0,
        approvedOvertimeMinutes: 0,
        isIncompleteCheckout: false,
      };
    }
    if (approvedLeaveStatus === "PAID_LEAVE" || approvedLeaveStatus === "UNPAID_LEAVE") {
      return {
        attendanceDate,
        status: approvedLeaveStatus,
        firstCheckInAt: null,
        lastCheckOutAt: null,
        scheduledMinutes,
        workedMinutes: 0,
        breakMinutes: 0,
        lateMinutes: 0,
        earlyDepartureMinutes: 0,
        extraMinutesRecorded: 0,
        approvedOvertimeMinutes: 0,
        isIncompleteCheckout: false,
      };
    }
    return {
      attendanceDate,
      status: "NOT_MARKED",
      firstCheckInAt: null,
      lastCheckOutAt: null,
      scheduledMinutes,
      workedMinutes: 0,
      breakMinutes: 0,
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      extraMinutesRecorded: 0,
      approvedOvertimeMinutes: 0,
      isIncompleteCheckout: false,
    };
  }

  const ordered = [...events].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));

  let activeWorkStartMs: number | null = null;
  let activeBreakStartMs: number | null = null;
  let grossWorkMinutes = 0;
  let breakMinutes = 0;
  let firstCheckInMs: number | null = null;
  let lastCheckOutMs: number | null = null;

  for (const ev of ordered) {
    const ts = Date.parse(ev.occurredAt);
    if (Number.isNaN(ts)) continue;

    switch (ev.eventType) {
      case "CHECK_IN":
        if (firstCheckInMs === null) firstCheckInMs = ts;
        if (activeWorkStartMs === null) activeWorkStartMs = ts;
        break;
      case "BREAK_START":
        if (activeBreakStartMs === null) activeBreakStartMs = ts;
        break;
      case "BREAK_END":
        if (activeBreakStartMs !== null) {
          breakMinutes += Math.max(0, Math.round((ts - activeBreakStartMs) / 60_000));
          activeBreakStartMs = null;
        }
        break;
      case "CHECK_OUT":
        lastCheckOutMs = ts;
        if (activeWorkStartMs !== null) {
          grossWorkMinutes += Math.max(0, Math.round((ts - activeWorkStartMs) / 60_000));
          activeWorkStartMs = null;
        }
        break;
    }
  }

  // Open CHECK_IN without matching CHECK_OUT -> never fabricate check-out!
  if (activeWorkStartMs !== null) {
    const effectiveLate =
      firstCheckInMs !== null
        ? Math.max(0, Math.round((firstCheckInMs - (startUtcMs + shift.graceMinutes * 60_000)) / 60_000))
        : 0;
    return {
      attendanceDate,
      status: "INCOMPLETE_CHECK_OUT",
      firstCheckInAt: firstCheckInMs ? new Date(firstCheckInMs).toISOString() : null,
      lastCheckOutAt: lastCheckOutMs ? new Date(lastCheckOutMs).toISOString() : null,
      scheduledMinutes,
      workedMinutes: Math.max(0, grossWorkMinutes - breakMinutes),
      breakMinutes,
      lateMinutes: effectiveLate,
      earlyDepartureMinutes: 0,
      extraMinutesRecorded: 0,
      approvedOvertimeMinutes: 0,
      isIncompleteCheckout: true,
    };
  }

  const netWorkedMinutes = Math.max(0, grossWorkMinutes - breakMinutes);
  const effectiveGraceMin = Math.max(shift.graceMinutes, policy.gracePeriodMinutes);
  const lateMinutes =
    firstCheckInMs !== null && firstCheckInMs > startUtcMs + effectiveGraceMin * 60_000
      ? Math.round((firstCheckInMs - startUtcMs) / 60_000)
      : 0;

  const earlyDepartureMinutes =
    lastCheckOutMs !== null && lastCheckOutMs < endUtcMs - policy.earlyDepartureThresholdMinutes * 60_000
      ? Math.round((endUtcMs - lastCheckOutMs) / 60_000)
      : 0;

  const extraMinutesRecorded = Math.max(0, netWorkedMinutes - scheduledMinutes);

  let status: EmployeeAttendanceStatus = "PRESENT";
  if (approvedLeaveStatus === "HALF_DAY_LEAVE" || (netWorkedMinutes >= policy.halfDayThresholdMinutes && netWorkedMinutes < policy.minWorkingMinutes)) {
    status = "HALF_DAY";
  } else if (netWorkedMinutes < policy.halfDayThresholdMinutes) {
    status = "ABSENT";
  } else if (lateMinutes > policy.lateThresholdMinutes) {
    status = "LATE";
  }

  return {
    attendanceDate,
    status,
    firstCheckInAt: firstCheckInMs ? new Date(firstCheckInMs).toISOString() : null,
    lastCheckOutAt: lastCheckOutMs ? new Date(lastCheckOutMs).toISOString() : null,
    scheduledMinutes,
    workedMinutes: netWorkedMinutes,
    breakMinutes,
    lateMinutes,
    earlyDepartureMinutes,
    extraMinutesRecorded,
    approvedOvertimeMinutes: 0, // Must be explicitly approved; extra working time is never automatically payable
    isIncompleteCheckout: false,
  };
}
