export type LeaveLifecycleStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING_APPROVAL"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN"
  | "CANCELLATION_REQUESTED"
  | "CANCELLED"
  | "COMPLETED";

export type LeaveTransactionType =
  | "OPENING"
  | "ACCRUAL"
  | "RESERVE"
  | "DEDUCT"
  | "RESTORE"
  | "CARRY_FORWARD"
  | "EXPIRE"
  | "ADJUSTMENT";

export type LeaveUnitDuration = "FULL_DAY" | "FIRST_HALF" | "SECOND_HALF";

export interface LeaveBalanceState {
  openingHundredths: number;
  accruedHundredths: number;
  usedHundredths: number;
  pendingReservedHundredths: number;
  carryForwardHundredths: number;
  expiredHundredths: number;
  adjustedHundredths: number;
  availableHundredths: number;
}

export interface LeaveDurationCalculationResult {
  startDate: string;
  endDate: string;
  calendarDays: number;
  workingDaysCount: number;
  holidaysExcludedCount: number;
  nonWorkingDaysExcludedCount: number;
  calculatedDaysHundredths: number;
  eligibleDates: string[];
}
