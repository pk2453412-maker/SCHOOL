export interface PayrollAdjustmentItem {
  id: string;
  category: "BONUS" | "INCENTIVE" | "ARREARS" | "OVERTIME" | "REIMBURSEMENT" | "RECOVERY" | "CORRECTION";
  direction: "EARNING" | "DEDUCTION";
  amountMinor: bigint;
  approvalStatus: string;
}

export function aggregateApprovedPayrollAdjustments(items: readonly PayrollAdjustmentItem[]): {
  overtimeMinor: bigint;
  bonusMinor: bigint;
  incentivesMinor: bigint;
  arrearsMinor: bigint;
  reimbursementMinor: bigint;
  otherDeductionsMinor: bigint;
  unapprovedCount: number;
} {
  let overtimeMinor = 0n;
  let bonusMinor = 0n;
  let incentivesMinor = 0n;
  let arrearsMinor = 0n;
  let reimbursementMinor = 0n;
  let otherDeductionsMinor = 0n;
  let unapprovedCount = 0;

  for (const item of items) {
    if (item.approvalStatus !== "APPROVED") {
      unapprovedCount += 1;
      continue;
    }
    if (item.amountMinor <= 0n) continue;

    if (item.direction === "EARNING") {
      switch (item.category) {
        case "OVERTIME": overtimeMinor += item.amountMinor; break;
        case "BONUS": bonusMinor += item.amountMinor; break;
        case "INCENTIVE": incentivesMinor += item.amountMinor; break;
        case "ARREARS": arrearsMinor += item.amountMinor; break;
        case "REIMBURSEMENT": reimbursementMinor += item.amountMinor; break;
        case "CORRECTION": arrearsMinor += item.amountMinor; break;
        default: break;
      }
    } else {
      otherDeductionsMinor += item.amountMinor;
    }
  }

  return {
    overtimeMinor,
    bonusMinor,
    incentivesMinor,
    arrearsMinor,
    reimbursementMinor,
    otherDeductionsMinor,
    unapprovedCount,
  };
}
