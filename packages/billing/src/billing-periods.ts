export const billingCycles = ["MONTHLY", "QUARTERLY", "HALF_YEARLY", "YEARLY"] as const;
export type BillingCycle = (typeof billingCycles)[number];

export const billingCycleMonths: Readonly<Record<BillingCycle, number>> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  HALF_YEARLY: 6,
  YEARLY: 12,
};

const MAX_PERIOD_INDEX = 12_000;

export function getBillingCycleMonths(cycle: BillingCycle): number {
  if (!Object.prototype.hasOwnProperty.call(billingCycleMonths, cycle)) {
    throw new TypeError("Billing cycle is unsupported");
  }
  const months = billingCycleMonths[cycle];
  if (!months) throw new TypeError("Billing cycle is unsupported");
  return months;
}

function addCalendarMonths(anchor: Date, months: number): Date {
  const targetMonthIndex = anchor.getUTCFullYear() * 12 + anchor.getUTCMonth() + months;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex % 12;
  if (targetYear < 1970 || targetYear > 9999) {
    throw new RangeError("Billing period is outside the supported UTC date range");
  }

  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const targetDay = Math.min(anchor.getUTCDate(), lastDayOfTargetMonth);
  const result = new Date(anchor.getTime());
  result.setUTCFullYear(targetYear, targetMonth, targetDay);
  return result;
}

export function getBillingPeriod(
  anchorStart: Date,
  cycle: BillingCycle,
  periodIndex = 0,
): { start: Date; endExclusive: Date } {
  if (!Number.isFinite(anchorStart.getTime())) {
    throw new TypeError("Billing period anchor must be a valid date");
  }
  if (!Number.isInteger(periodIndex) || periodIndex < 0 || periodIndex > MAX_PERIOD_INDEX) {
    throw new RangeError("Billing period index is outside the supported range");
  }

  const months = getBillingCycleMonths(cycle);

  const start = addCalendarMonths(anchorStart, months * periodIndex);
  const endExclusive = addCalendarMonths(anchorStart, months * (periodIndex + 1));
  return { start, endExclusive };
}
