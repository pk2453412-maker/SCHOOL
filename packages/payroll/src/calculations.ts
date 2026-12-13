import { createHash } from "node:crypto";
import { multiplyRatioRoundHalfUp } from "@arclivo/finance/money";
import type { PayrollEntryStatus, SalaryComponentSpec, StatutoryMode } from "./types/index";
import { buildSegmentedEarnings, type CalculatedEarningLine } from "./earnings/index";
import { buildEmployeeDeductions, type CalculatedDeductionLine } from "./deductions/index";
import { calculateCalendarPayableUnits } from "./attendance/index";

export { calculateCalendarPayableUnits };

export interface PayrollSegmentInput {
  compensationId: string;
  payableUnits: number;
  denominatorUnits: number;
  basicMinor: bigint;
  hraMinor: bigint;
  travelAllowanceMinor: bigint;
  specialAllowanceMinor: bigint;
  otherAllowances?: readonly SalaryComponentSpec[];
}

export interface CalculatePayrollEntryInput {
  employeeId: string;
  currency?: string;
  segments: readonly PayrollSegmentInput[];
  overtimeMinor?: bigint;
  bonusMinor?: bigint;
  incentivesMinor?: bigint;
  arrearsMinor?: bigint;
  reimbursementMinor?: bigint;
  advanceRecoveryMinor?: bigint;
  loanRecoveryMinor?: bigint;
  approvedOtherDeductionMinor?: bigint;
  statutoryMode: StatutoryMode;
  unresolvedAttendanceExceptions?: boolean;
  attendanceFinalized?: boolean;
}

export interface CalculatedPayrollEntryResult {
  employeeId: string;
  earnings: CalculatedEarningLine[];
  deductions: CalculatedDeductionLine[];
  grossEarningsMinor: bigint;
  totalDeductionsMinor: bigint;
  netSalaryMinor: bigint;
  employerContributionMinor: bigint;
  status: PayrollEntryStatus;
  reviewFlags: string[];
  statutoryRuleVersionId: string | null;
}

export function calculateConfiguredStatutoryAmounts(input: {
  grossEarningsMinor: bigint;
  basicEarningsMinor: bigint;
  employeeRateBps: number;
  employerRateBps: number;
  wageCeilingMinor?: bigint | null;
  taxWithholdingMinor?: bigint;
}): { employeeDeductionMinor: bigint; employerContributionMinor: bigint; taxWithholdingMinor: bigint } {
  const base =
    input.wageCeilingMinor && input.wageCeilingMinor > 0n && input.basicEarningsMinor > input.wageCeilingMinor
      ? input.wageCeilingMinor
      : input.basicEarningsMinor;
  const employeeDeductionMinor =
    input.employeeRateBps > 0 ? multiplyRatioRoundHalfUp(base, BigInt(input.employeeRateBps), 10_000n) : 0n;
  const employerContributionMinor =
    input.employerRateBps > 0 ? multiplyRatioRoundHalfUp(base, BigInt(input.employerRateBps), 10_000n) : 0n;
  return {
    employeeDeductionMinor,
    employerContributionMinor,
    taxWithholdingMinor: input.taxWithholdingMinor ?? 0n,
  };
}

export function calculatePayrollEntry(input: CalculatePayrollEntryInput): CalculatedPayrollEntryResult {
  const reviewFlags: string[] = [];
  if (input.attendanceFinalized === false) {
    reviewFlags.push("ATTENDANCE_NOT_FINALIZED");
  }
  if (input.unresolvedAttendanceExceptions) {
    reviewFlags.push("UNRESOLVED_ATTENDANCE_EXCEPTIONS");
  }

  const { lines: earnings, grossEarningsMinor } = buildSegmentedEarnings({
    segments: input.segments,
    overtimeMinor: input.overtimeMinor,
    bonusMinor: input.bonusMinor,
    incentivesMinor: input.incentivesMinor,
    arrearsMinor: input.arrearsMinor,
    reimbursementMinor: input.reimbursementMinor,
  });

  let statutoryEmp = 0n;
  let employerContrib = 0n;
  let taxWithholding = 0n;
  let statutoryRuleVersionId: string | null = null;

  if (input.statutoryMode.configured) {
    statutoryEmp = input.statutoryMode.employeeContributionMinor;
    employerContrib = input.statutoryMode.employerContributionMinor;
    taxWithholding = input.statutoryMode.taxWithholdingMinor;
    statutoryRuleVersionId = input.statutoryMode.ruleVersionId;
  } else if (!input.statutoryMode.reviewedExempt) {
    // Critical Section 53 rule: NEVER silently assume zero statutory deductions if unconfigured!
    reviewFlags.push("STATUTORY_RULES_UNCONFIGURED");
  }

  const deductionResult = buildEmployeeDeductions({
    grossEarningsMinor,
    statutoryEmployeeDeductionMinor: statutoryEmp,
    taxWithholdingMinor: taxWithholding,
    advanceRecoveryMinor: input.advanceRecoveryMinor ?? 0n,
    loanRecoveryMinor: input.loanRecoveryMinor ?? 0n,
    approvedOtherDeductionMinor: input.approvedOtherDeductionMinor ?? 0n,
    grossAlreadyProrated: true,
  });

  if (deductionResult.negativeNetPayFlag) {
    reviewFlags.push("NEGATIVE_NET_PAY");
  }

  const status: PayrollEntryStatus =
    reviewFlags.length > 0 ? "REVIEW_REQUIRED" : "APPROVED";

  return {
    employeeId: input.employeeId,
    earnings,
    deductions: deductionResult.lines,
    grossEarningsMinor,
    totalDeductionsMinor: deductionResult.totalDeductionsMinor,
    netSalaryMinor: deductionResult.netSalaryMinor,
    employerContributionMinor: employerContrib,
    status,
    reviewFlags,
    statutoryRuleVersionId,
  };
}

export function hashPayrollSnapshot(snapshot: unknown): string {
  const json = JSON.stringify(snapshot, (_, value) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  return createHash("sha256").update(json).digest("hex");
}
