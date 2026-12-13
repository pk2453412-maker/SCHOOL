import type { FeeRefundStatus } from "../types/index";
import { maxBigInt } from "../money";

export interface RefundEvaluation {
  eligibleRefundableMinor: bigint;
  alreadyRefundedOrPendingMinor: bigint;
  requestedRefundMinor: bigint;
  remainingAfterRequestMinor: bigint;
}

export function calculateRefundableAmount(input: {
  verifiedPaymentMinor: bigint;
  completedRefundsMinor: bigint;
  pendingOrApprovedRefundsMinor: bigint;
  reversedAmountMinor?: bigint;
}): bigint {
  const reversed = input.reversedAmountMinor ?? 0n;
  return maxBigInt(
    0n,
    input.verifiedPaymentMinor - reversed - input.completedRefundsMinor - input.pendingOrApprovedRefundsMinor,
  );
}

export function evaluateRefundRequest(input: {
  verifiedPaymentMinor: bigint;
  completedRefundsMinor: bigint;
  pendingOrApprovedRefundsMinor: bigint;
  reversedAmountMinor?: bigint;
  requestedRefundMinor: bigint;
}): RefundEvaluation {
  if (input.requestedRefundMinor <= 0n) {
    throw new RangeError("Refund amount must be greater than zero");
  }
  const alreadyRefundedOrPendingMinor =
    input.completedRefundsMinor + input.pendingOrApprovedRefundsMinor + (input.reversedAmountMinor ?? 0n);
  const eligibleRefundableMinor = calculateRefundableAmount(input);
  if (input.requestedRefundMinor > eligibleRefundableMinor) {
    throw new Error(
      `Requested refund (${input.requestedRefundMinor}) exceeds available refundable amount (${eligibleRefundableMinor})`,
    );
  }
  return {
    eligibleRefundableMinor,
    alreadyRefundedOrPendingMinor,
    requestedRefundMinor: input.requestedRefundMinor,
    remainingAfterRequestMinor: eligibleRefundableMinor - input.requestedRefundMinor,
  };
}

export function assertCanTransitionRefundStatus(
  from: FeeRefundStatus,
  to: FeeRefundStatus,
): void {
  const allowed: Record<FeeRefundStatus, readonly FeeRefundStatus[]> = {
    REQUESTED: ["APPROVED", "REJECTED"],
    APPROVED: ["PENDING", "COMPLETED", "FAILED", "PARTIALLY_COMPLETED"],
    PENDING: ["PARTIALLY_COMPLETED", "COMPLETED", "FAILED"],
    PARTIALLY_COMPLETED: ["COMPLETED", "FAILED"],
    FAILED: ["PENDING", "COMPLETED"],
    COMPLETED: [],
    REJECTED: [],
  };
  if (!allowed[from].includes(to)) {
    throw new Error(`Invalid fee refund transition: ${from} -> ${to}`);
  }
}
