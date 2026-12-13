import { minBigInt } from "@arclivo/finance/money";

export interface AdvanceRecoveryScheduleRow {
  installmentNumber: number;
  plannedAmountMinor: bigint;
  remainingBalanceAfterMinor: bigint;
}

export function buildRepaymentSchedule(input: {
  principalMinor: bigint;
  monthlyRecoveryMinor: bigint;
}): AdvanceRecoveryScheduleRow[] {
  if (input.principalMinor <= 0n || input.monthlyRecoveryMinor <= 0n) {
    throw new RangeError("Advance principal and monthly recovery must be greater than zero");
  }
  const rows: AdvanceRecoveryScheduleRow[] = [];
  let remaining = input.principalMinor;
  let n = 1;
  while (remaining > 0n && n <= 120) {
    const recovery = minBigInt(remaining, input.monthlyRecoveryMinor);
    remaining -= recovery;
    rows.push({
      installmentNumber: n,
      plannedAmountMinor: recovery,
      remainingBalanceAfterMinor: remaining,
    });
    n += 1;
  }
  return rows;
}

export function computeSafePeriodRecovery(input: {
  isDisbursed: boolean;
  approvalStatus: string;
  remainingPrincipalMinor: bigint;
  scheduledMonthlyRecoveryMinor: bigint;
  alreadyRecoveredThisPeriod: boolean;
}): {
  recoverableMinor: bigint;
  blockedReason?: string;
} {
  if (input.approvalStatus !== "APPROVED" || !input.isDisbursed) {
    return {
      recoverableMinor: 0n,
      blockedReason: "Advance or loan must be approved and actually disbursed before recovery can start",
    };
  }
  if (input.alreadyRecoveredThisPeriod) {
    return {
      recoverableMinor: 0n,
      blockedReason: "Duplicate advance recovery blocked for the same payroll period",
    };
  }
  if (input.remainingPrincipalMinor <= 0n || input.scheduledMonthlyRecoveryMinor <= 0n) {
    return { recoverableMinor: 0n };
  }
  return {
    recoverableMinor: minBigInt(input.remainingPrincipalMinor, input.scheduledMonthlyRecoveryMinor),
  };
}
