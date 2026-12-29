import type {
  LibraryCirculationPolicy,
  LibraryCopyCondition,
  LibraryCopyStatus,
  OverdueFineQuote,
} from "../types/index";

function assertValidDate(date: Date, fieldName: string): void {
  if (Number.isNaN(date.getTime())) throw new RangeError(`${fieldName} must be a valid date.`);
}

function utcDay(date: Date): Date {
  assertValidDate(date, "date");
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export interface SchoolDayBoundaries {
  /** Start of this calendar day as an instant in the school's timezone. */
  startsAt: Date;
  /** Start of the next calendar day as an instant in the school's timezone. */
  endsAt: Date;
  /** The same calendar day represented as UTC-midnight dates, for date-only values. */
  dateStartsAt: Date;
  dateEndsAt: Date;
}

/** Resolve both timestamp and date-only boundaries for a school's local calendar day. */
export function getSchoolDayBoundaries(reference: Date, timezone: string, calendarDate?: Date): SchoolDayBoundaries {
  assertValidDate(reference, "reference");
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  function localDateEpoch(instant: number): number {
    const parts = formatter.formatToParts(instant);
    const field = (name: string) => Number(parts.find((part) => part.type === name)?.value);
    return Date.UTC(field("year"), field("month") - 1, field("day"));
  }

  function firstInstantOfDate(dateEpoch: number): Date {
    let low = dateEpoch - 36 * 60 * 60_000;
    let high = dateEpoch + 36 * 60 * 60_000;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (localDateEpoch(middle) >= dateEpoch) high = middle;
      else low = middle;
    }
    if (localDateEpoch(high) !== dateEpoch) {
      throw new RangeError("The local calendar day does not exist in this timezone.");
    }
    return new Date(high);
  }

  const dateStartsAt = calendarDate ? utcDay(calendarDate) : new Date(localDateEpoch(reference.getTime()));
  const dateEndsAt = new Date(dateStartsAt);
  dateEndsAt.setUTCDate(dateEndsAt.getUTCDate() + 1);
  return {
    startsAt: firstInstantOfDate(dateStartsAt.getTime()),
    endsAt: firstInstantOfDate(dateEndsAt.getTime()),
    dateStartsAt,
    dateEndsAt,
  };
}

export function calculateDueAt(issuedAt: Date, loanDays: number): Date {
  assertValidDate(issuedAt, "issuedAt");
  if (!Number.isInteger(loanDays) || loanDays < 1 || loanDays > 365) {
    throw new RangeError("loanDays must be an integer between 1 and 365.");
  }
  const dueAt = utcDay(issuedAt);
  dueAt.setUTCDate(dueAt.getUTCDate() + loanDays);
  return dueAt;
}

export function calculateOverdueFine(input: {
  dueAt: Date;
  returnedAt: Date;
  graceDays: number;
  fineMinorPerDay: bigint;
}): OverdueFineQuote {
  const dueAt = utcDay(input.dueAt);
  const returnedAt = utcDay(input.returnedAt);
  if (!Number.isInteger(input.graceDays) || input.graceDays < 0 || input.graceDays > 365) {
    throw new RangeError("graceDays must be an integer between 0 and 365.");
  }
  if (input.fineMinorPerDay < 0n) throw new RangeError("fineMinorPerDay cannot be negative.");

  const elapsedDays = Math.max(
    0,
    Math.floor((returnedAt.getTime() - dueAt.getTime()) / 86_400_000),
  );
  const overdueDays = Math.max(0, elapsedDays - input.graceDays);
  return { overdueDays, amountMinor: BigInt(overdueDays) * input.fineMinorPerDay };
}

export function validateCirculationPolicy(policy: LibraryCirculationPolicy): void {
  if (!Number.isInteger(policy.maxLoans) || policy.maxLoans < 1 || policy.maxLoans > 100) {
    throw new RangeError("maxLoans must be an integer between 1 and 100.");
  }
  if (!Number.isInteger(policy.maxRenewals) || policy.maxRenewals < 0 || policy.maxRenewals > 20) {
    throw new RangeError("maxRenewals must be an integer between 0 and 20.");
  }
  if (!Number.isInteger(policy.graceDays) || policy.graceDays < 0 || policy.graceDays > 365) {
    throw new RangeError("graceDays must be an integer between 0 and 365.");
  }
  if (policy.fineMinorPerDay < 0n) throw new RangeError("fineMinorPerDay cannot be negative.");
  if (!Number.isInteger(policy.loanDays) || policy.loanDays < 1 || policy.loanDays > 365) {
    throw new RangeError("loanDays must be an integer between 1 and 365.");
  }
}

export function getCopyStatusAfterReturn(condition: LibraryCopyCondition): LibraryCopyStatus {
  return condition === "DAMAGED" ? "DAMAGED" : "AVAILABLE";
}

export function canRenewLoan(input: {
  status: "ACTIVE" | "RETURNED" | "LOST";
  renewalCount: number;
  maxRenewals: number;
  hasActiveReservation: boolean;
}): boolean {
  return (
    input.status === "ACTIVE" &&
    Number.isInteger(input.renewalCount) &&
    Number.isInteger(input.maxRenewals) &&
    input.renewalCount >= 0 &&
    input.maxRenewals >= 0 &&
    input.renewalCount < input.maxRenewals &&
    !input.hasActiveReservation
  );
}
