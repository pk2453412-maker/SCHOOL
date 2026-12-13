export const libraryCopyStatuses = [
  "AVAILABLE",
  "ON_LOAN",
  "RESERVED",
  "DAMAGED",
  "LOST",
  "UNDER_REPAIR",
  "WITHDRAWN",
] as const;

export const libraryCopyConditions = ["NEW", "GOOD", "FAIR", "DAMAGED"] as const;
export const libraryMemberTypes = ["STUDENT", "TEACHER", "STAFF"] as const;
export const libraryMemberStatuses = ["ACTIVE", "SUSPENDED", "EXPIRED", "CLOSED"] as const;
export const libraryLoanStatuses = ["ACTIVE", "RETURNED", "LOST"] as const;
export const libraryReservationStatuses = [
  "WAITING",
  "READY",
  "FULFILLED",
  "CANCELLED",
  "EXPIRED",
] as const;

export type LibraryCopyStatus = (typeof libraryCopyStatuses)[number];
export type LibraryCopyCondition = (typeof libraryCopyConditions)[number];
export type LibraryMemberType = (typeof libraryMemberTypes)[number];
export type LibraryMemberStatus = (typeof libraryMemberStatuses)[number];
export type LibraryLoanStatus = (typeof libraryLoanStatuses)[number];
export type LibraryReservationStatus = (typeof libraryReservationStatuses)[number];

export interface LibraryCirculationPolicy {
  loanDays: number;
  maxLoans: number;
  maxRenewals: number;
  graceDays: number;
  fineMinorPerDay: bigint;
}

export interface OverdueFineQuote {
  overdueDays: number;
  amountMinor: bigint;
}
