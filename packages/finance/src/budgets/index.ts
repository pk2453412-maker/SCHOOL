export interface BudgetVarianceLine {
  budgetLineId: string;
  accountCode: string;
  accountName: string;
  approvedMinor: bigint;
  actualPostedMinor: bigint;
  remainingMinor: bigint;
  utilizationPercent: number;
  alertLevel: "OK" | "WARNING" | "EXCEEDED";
}

export function evaluateBudgetVariance(input: {
  warningThresholdPercent?: number;
  lines: readonly {
    id: string;
    accountCode: string;
    accountName: string;
    approvedMinor: bigint;
    actualPostedMinor: bigint;
  }[];
}): {
  totalApprovedMinor: bigint;
  totalActualPostedMinor: bigint;
  totalRemainingMinor: bigint;
  lines: BudgetVarianceLine[];
} {
  const warnPct = input.warningThresholdPercent ?? 80;
  let totalApprovedMinor = 0n;
  let totalActualPostedMinor = 0n;
  let totalRemainingMinor = 0n;

  const lines: BudgetVarianceLine[] = input.lines.map((line) => {
    totalApprovedMinor += line.approvedMinor;
    totalActualPostedMinor += line.actualPostedMinor;
    const remainingMinor = line.approvedMinor - line.actualPostedMinor;
    totalRemainingMinor += remainingMinor;
    const utilizationPercent =
      line.approvedMinor > 0n
        ? Math.round(Number((line.actualPostedMinor * 10_000n) / line.approvedMinor)) / 100
        : line.actualPostedMinor > 0n
          ? 100
          : 0;
    const alertLevel: BudgetVarianceLine["alertLevel"] =
      line.actualPostedMinor > line.approvedMinor
        ? "EXCEEDED"
        : utilizationPercent >= warnPct
          ? "WARNING"
          : "OK";
    return {
      budgetLineId: line.id,
      accountCode: line.accountCode,
      accountName: line.accountName,
      approvedMinor: line.approvedMinor,
      actualPostedMinor: line.actualPostedMinor,
      remainingMinor,
      utilizationPercent,
      alertLevel,
    };
  });

  return {
    totalApprovedMinor,
    totalActualPostedMinor,
    totalRemainingMinor,
    lines,
  };
}
