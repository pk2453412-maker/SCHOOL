export interface CalculatedDeductionLine {
  code: string;
  name: string;
  amountMinor: bigint;
}

export function buildEmployeeDeductions(input: {
  grossEarningsMinor: bigint;
  statutoryEmployeeDeductionMinor: bigint;
  taxWithholdingMinor: bigint;
  advanceRecoveryMinor: bigint;
  loanRecoveryMinor: bigint;
  approvedOtherDeductionMinor: bigint;
  /**
   * Unpaid leave penalty is ONLY included if gross earnings were NOT already prorated downward.
   * Prevents double deduction of unpaid leave!
   */
  explicitUnpaidLeaveAdjustmentMinor?: bigint;
  grossAlreadyProrated?: boolean;
}): {
  lines: CalculatedDeductionLine[];
  totalDeductionsMinor: bigint;
  netSalaryMinor: bigint;
  negativeNetPayFlag: boolean;
} {
  if (input.explicitUnpaidLeaveAdjustmentMinor && input.explicitUnpaidLeaveAdjustmentMinor > 0n && input.grossAlreadyProrated) {
    throw new Error(
      "Duplicate unpaid-leave deduction blocked: attendance proration already reduced gross earnings",
    );
  }

  const lines: CalculatedDeductionLine[] = [];
  if (input.statutoryEmployeeDeductionMinor > 0n) {
    lines.push({
      code: "STATUTORY_EMP",
      name: "Statutory Employee Contribution",
      amountMinor: input.statutoryEmployeeDeductionMinor,
    });
  }
  if (input.taxWithholdingMinor > 0n) {
    lines.push({
      code: "TDS",
      name: "Income Tax Withholding",
      amountMinor: input.taxWithholdingMinor,
    });
  }
  if (input.advanceRecoveryMinor > 0n) {
    lines.push({
      code: "ADV_RECOVERY",
      name: "Salary Advance Recovery",
      amountMinor: input.advanceRecoveryMinor,
    });
  }
  if (input.loanRecoveryMinor > 0n) {
    lines.push({
      code: "LOAN_RECOVERY",
      name: "Employee Loan Recovery",
      amountMinor: input.loanRecoveryMinor,
    });
  }
  if (input.explicitUnpaidLeaveAdjustmentMinor && input.explicitUnpaidLeaveAdjustmentMinor > 0n) {
    lines.push({
      code: "UNPAID_LEAVE_ADJ",
      name: "Unpaid Leave Adjustment",
      amountMinor: input.explicitUnpaidLeaveAdjustmentMinor,
    });
  }
  if (input.approvedOtherDeductionMinor > 0n) {
    lines.push({
      code: "OTHER_DED",
      name: "Authorized Deduction / Recovery",
      amountMinor: input.approvedOtherDeductionMinor,
    });
  }

  const totalDeductionsMinor = lines.reduce((sum, l) => sum + l.amountMinor, 0n);
  const netSalaryMinor = input.grossEarningsMinor - totalDeductionsMinor;
  return {
    lines,
    totalDeductionsMinor,
    netSalaryMinor,
    negativeNetPayFlag: netSalaryMinor < 0n,
  };
}
