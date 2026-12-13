import type { LeaveBalanceState, LeaveDurationCalculationResult, LeaveUnitDuration } from "../types/index";

/**
 * Exact integer-hundredths leave balance equation (1 day = 100 units, half day = 50 units).
 */
export function computeAvailableLeaveHundredths(state: Omit<LeaveBalanceState, "availableHundredths">): number {
  return (
    state.openingHundredths +
    state.accruedHundredths +
    state.carryForwardHundredths +
    state.adjustedHundredths -
    state.usedHundredths -
    state.pendingReservedHundredths -
    state.expiredHundredths
  );
}

/**
 * Computes exact leave days from [startDate..endDate] excluding holidays and non-working weekdays
 * unless policy sets `countNonWorkingDays = true`.
 */
export function calculateLeaveDaysBreakdown(params: {
  startDate: string;
  endDate: string;
  unitDuration: LeaveUnitDuration;
  workingWeekdays: number[]; // e.g., [1,2,3,4,5]
  holidayDates: string[]; // YYYY-MM-DD
  countNonWorkingDays: boolean;
}): LeaveDurationCalculationResult {
  const { startDate, endDate, unitDuration, workingWeekdays, holidayDates, countNonWorkingDays } = params;
  const holidaySet = new Set(holidayDates);
  const workingSet = new Set(workingWeekdays);

  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  let cursorMs = Date.UTC(sy!, sm! - 1, sd!);
  const endMs = Date.UTC(ey!, em! - 1, ed!);

  let calendarDays = 0;
  let workingDaysCount = 0;
  let holidaysExcludedCount = 0;
  let nonWorkingDaysExcludedCount = 0;
  const eligibleDates: string[] = [];

  while (cursorMs <= endMs && calendarDays < 370) {
    calendarDays += 1;
    const d = new Date(cursorMs);
    const iso = d.toISOString().slice(0, 10);
    const weekday = d.getUTCDay();

    if (countNonWorkingDays) {
      workingDaysCount += 1;
      eligibleDates.push(iso);
    } else if (holidaySet.has(iso)) {
      holidaysExcludedCount += 1;
    } else if (!workingSet.has(weekday)) {
      nonWorkingDaysExcludedCount += 1;
    } else {
      workingDaysCount += 1;
      eligibleDates.push(iso);
    }
    cursorMs += 24 * 60 * 60_000;
  }

  let calculatedDaysHundredths = workingDaysCount * 100;
  if (unitDuration !== "FULL_DAY" && startDate === endDate && workingDaysCount === 1) {
    calculatedDaysHundredths = 50;
  }

  return {
    startDate,
    endDate,
    calendarDays,
    workingDaysCount,
    holidaysExcludedCount,
    nonWorkingDaysExcludedCount,
    calculatedDaysHundredths,
    eligibleDates,
  };
}

/**
 * Computes monthly/annual accrual with optional joining-date proration.
 */
export function calculateProratedAccrualHundredths(params: {
  annualEntitlementHundredths: number;
  accrualFrequency: "ANNUAL" | "MONTHLY" | "QUARTERLY" | "NONE";
  joiningDate: string;
  cycleYear: number;
  prorateOnJoin: boolean;
}): number {
  if (params.accrualFrequency === "NONE" || params.annualEntitlementHundredths <= 0) return 0;

  let basePerPeriod = params.annualEntitlementHundredths;
  if (params.accrualFrequency === "MONTHLY") basePerPeriod = Math.round(params.annualEntitlementHundredths / 12);
  if (params.accrualFrequency === "QUARTERLY") basePerPeriod = Math.round(params.annualEntitlementHundredths / 4);

  if (!params.prorateOnJoin) return basePerPeriod;

  const [jy, jm, jd] = params.joiningDate.split("-").map(Number);
  if (jy === params.cycleYear && params.accrualFrequency === "MONTHLY" && jd! > 15) {
    return Math.round(basePerPeriod / 2);
  }
  if (jy === params.cycleYear && params.accrualFrequency === "ANNUAL") {
    const remainingMonths = Math.max(1, 13 - jm!);
    return Math.round((params.annualEntitlementHundredths * remainingMonths) / 12);
  }
  return basePerPeriod;
}
