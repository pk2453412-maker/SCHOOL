import { maxBigInt } from "@arclivo/finance/money";

export interface FinalSettlementWorksheetInput {
  employeeId: string;
  lastWorkingDate: Date;
  outstandingSalaryMinor: bigint;
  approvedReimbursementsMinor: bigint;
  outstandingAdvancesAndLoansMinor: bigint;
  leaveEncashmentPolicyConfigured: boolean;
  leaveEncashmentMinor?: bigint;
  statutoryGratuityPolicyConfigured: boolean;
  statutoryGratuityMinor?: bigint;
  clearanceCompleted: boolean;
}

export function evaluateEmployeeFinalSettlement(input: FinalSettlementWorksheetInput): {
  grossPayableMinor: bigint;
  recoveriesMinor: bigint;
  netSettlementMinor: bigint;
  requiresEmployerRecoveryMinor: bigint;
  reviewFlags: string[];
} {
  const reviewFlags: string[] = [];
  if (!input.clearanceCompleted) {
    reviewFlags.push("EXIT_CLEARANCE_PENDING");
  }
  if (!input.leaveEncashmentPolicyConfigured && (input.leaveEncashmentMinor ?? 0n) > 0n) {
    throw new Error("Leave encashment cannot be fabricated without an approved contractual/statutory rule");
  }
  if (!input.statutoryGratuityPolicyConfigured && (input.statutoryGratuityMinor ?? 0n) > 0n) {
    throw new Error("Statutory gratuity/severance cannot be fabricated without verified rule configuration");
  }

  const leaveEncash = input.leaveEncashmentPolicyConfigured ? (input.leaveEncashmentMinor ?? 0n) : 0n;
  const gratuity = input.statutoryGratuityPolicyConfigured ? (input.statutoryGratuityMinor ?? 0n) : 0n;

  const grossPayableMinor =
    input.outstandingSalaryMinor + input.approvedReimbursementsMinor + leaveEncash + gratuity;
  const net = grossPayableMinor - input.outstandingAdvancesAndLoansMinor;
  if (net < 0n) reviewFlags.push("NET_RECOVERY_DUE_FROM_EMPLOYEE");

  return {
    grossPayableMinor,
    recoveriesMinor: input.outstandingAdvancesAndLoansMinor,
    netSettlementMinor: maxBigInt(0n, net),
    requiresEmployerRecoveryMinor: net < 0n ? -net : 0n,
    reviewFlags,
  };
}
