import type { CompensationSegmentInput } from "../types/index";

export interface ActiveCompensationWindow {
  compensationId: string;
  salaryStructureId: string | null;
  windowStart: Date;
  windowEnd: Date;
  activeDays: number;
  segment: CompensationSegmentInput;
}

function dayStartUtc(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function countInclusiveUtcDays(start: Date, end: Date): number {
  const diff = dayStartUtc(end) - dayStartUtc(start);
  if (diff < 0) return 0;
  return Math.floor(diff / 86_400_000) + 1;
}

/**
 * Evaluates employee employment eligibility & selects effective-dated compensation segments
 * for a payroll period, supporting mid-month joining, mid-month resignation, and mid-period salary revisions.
 */
export function selectEffectiveCompensationWindows(input: {
  employmentStartDate: Date;
  employmentEndDate: Date | null;
  employmentStatus: string;
  periodStart: Date;
  periodEnd: Date;
  compensations: readonly CompensationSegmentInput[];
  allowContractOrVisiting?: boolean;
}): {
  eligible: boolean;
  reasonIfIneligible?: string;
  employedStart: Date;
  employedEnd: Date;
  totalEmployedCalendarDays: number;
  windows: ActiveCompensationWindow[];
} {
  if (
    input.employmentStatus !== "ACTIVE" &&
    input.employmentStatus !== "ON_LEAVE" &&
    !(input.allowContractOrVisiting && input.employmentStatus === "CONTRACT")
  ) {
    return {
      eligible: false,
      reasonIfIneligible: `Employee lifecycle status ${input.employmentStatus} is ineligible for regular payroll`,
      employedStart: input.periodStart,
      employedEnd: input.periodEnd,
      totalEmployedCalendarDays: 0,
      windows: [],
    };
  }

  const pStart = dayStartUtc(input.periodStart);
  const pEnd = dayStartUtc(input.periodEnd);
  const empStart = Math.max(pStart, dayStartUtc(input.employmentStartDate));
  const empEnd = input.employmentEndDate ? Math.min(pEnd, dayStartUtc(input.employmentEndDate)) : pEnd;

  if (empEnd < empStart) {
    return {
      eligible: false,
      reasonIfIneligible: "Employee employment dates do not overlap payroll period",
      employedStart: new Date(empStart),
      employedEnd: new Date(empEnd),
      totalEmployedCalendarDays: 0,
      windows: [],
    };
  }

  const sorted = [...input.compensations].sort(
    (a, b) => dayStartUtc(a.effectiveFrom) - dayStartUtc(b.effectiveFrom),
  );
  const windows: ActiveCompensationWindow[] = [];

  for (const comp of sorted) {
    const cStart = Math.max(empStart, dayStartUtc(comp.effectiveFrom));
    const cEnd = comp.effectiveTo ? Math.min(empEnd, dayStartUtc(comp.effectiveTo)) : empEnd;
    if (cEnd >= cStart) {
      windows.push({
        compensationId: comp.compensationId,
        salaryStructureId: comp.salaryStructureId,
        windowStart: new Date(cStart),
        windowEnd: new Date(cEnd),
        activeDays: Math.floor((cEnd - cStart) / 86_400_000) + 1,
        segment: comp,
      });
    }
  }

  if (windows.length === 0) {
    return {
      eligible: false,
      reasonIfIneligible: "No effective compensation record found overlapping active employment dates in this period",
      employedStart: new Date(empStart),
      employedEnd: new Date(empEnd),
      totalEmployedCalendarDays: Math.floor((empEnd - empStart) / 86_400_000) + 1,
      windows: [],
    };
  }

  return {
    eligible: true,
    employedStart: new Date(empStart),
    employedEnd: new Date(empEnd),
    totalEmployedCalendarDays: Math.floor((empEnd - empStart) / 86_400_000) + 1,
    windows,
  };
}
