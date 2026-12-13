import type { PayrollRunStatus } from "../types/index";

export function assertValidPayrollPeriodRange(startDate: Date, endDate: Date, paymentDate: Date): void {
  if (endDate.getTime() < startDate.getTime()) {
    throw new Error("Payroll period end date cannot precede start date");
  }
  if (paymentDate.getTime() < startDate.getTime()) {
    throw new Error("Payroll payment date cannot precede period start date");
  }
}

export function assertCanTransitionPayrollRunStatus(
  from: PayrollRunStatus,
  to: PayrollRunStatus,
): void {
  const allowed: Record<PayrollRunStatus, readonly PayrollRunStatus[]> = {
    DRAFT: ["CALCULATING", "CANCELLED"],
    CALCULATING: ["REVIEW_REQUIRED", "PENDING_APPROVAL", "FAILED"],
    REVIEW_REQUIRED: ["CALCULATING", "PENDING_APPROVAL", "CANCELLED"],
    PENDING_APPROVAL: ["APPROVED", "REVIEW_REQUIRED", "CALCULATING", "CANCELLED"],
    APPROVED: ["POSTED", "CANCELLED"],
    POSTED: ["PARTIALLY_PAID", "PAID", "FAILED"],
    PARTIALLY_PAID: ["PAID", "FAILED"],
    PAID: [],
    FAILED: ["CALCULATING", "REVIEW_REQUIRED", "POSTED"],
    CANCELLED: [],
  };
  if (!allowed[from].includes(to)) {
    throw new Error(`Invalid payroll run transition: ${from} -> ${to}`);
  }
}

export function assertNoDuplicateRegularEmployeeRun(input: {
  runType: "REGULAR" | "ADJUSTMENT" | "FINAL_SETTLEMENT";
  existingRegularPeriodEmployeeIds: ReadonlySet<string>;
  employeeId: string;
}): void {
  if (input.runType === "REGULAR" && input.existingRegularPeriodEmployeeIds.has(input.employeeId)) {
    throw new Error(
      `Duplicate regular payroll entry blocked for employee ${input.employeeId} in the same payroll period; use an ADJUSTMENT run instead.`,
    );
  }
}
