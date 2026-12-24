import { assertMinorUnits, roundRatioHalfUp } from "./money";

export const commissionEventKinds = ["FIRST_COLLECTION", "RENEWAL_COLLECTION", "REFUND_ADJUSTMENT"] as const;
export type CommissionEventKind = (typeof commissionEventKinds)[number];

export interface CommissionPolicy {
  firstCollectionRateBasisPoints: number;
  renewalCollectionRateBasisPoints: number;
  holdingDays: number;
}

export const defaultCommissionPolicy: CommissionPolicy = {
  firstCollectionRateBasisPoints: 2_000,
  renewalCollectionRateBasisPoints: 1_000,
  holdingDays: 15,
};

function assertRate(rateBasisPoints: number): void {
  if (!Number.isInteger(rateBasisPoints) || rateBasisPoints < 0 || rateBasisPoints > 10_000) {
    throw new RangeError("Commission rate must be between 0 and 10,000 basis points");
  }
}

export function calculateCollectedCommission(input: {
  eligibleInvoiceMinor: bigint;
  invoiceTotalMinor: bigint;
  collectedBeforeMinor: bigint;
  collectedNowMinor: bigint;
  eligiblePreviouslyRecordedMinor: bigint;
  commissionPreviouslyRecordedMinor?: bigint;
  rateBasisPoints: number;
}): { eligibleBasisMinor: bigint; commissionMinor: bigint } {
  assertRate(input.rateBasisPoints);
  assertMinorUnits(input.eligibleInvoiceMinor);
  assertMinorUnits(input.invoiceTotalMinor);
  assertMinorUnits(input.collectedBeforeMinor);
  assertMinorUnits(input.collectedNowMinor);
  assertMinorUnits(input.eligiblePreviouslyRecordedMinor);
  assertMinorUnits(input.commissionPreviouslyRecordedMinor ?? 0n);
  if (input.invoiceTotalMinor === 0n || input.eligibleInvoiceMinor > input.invoiceTotalMinor ||
      input.collectedBeforeMinor + input.collectedNowMinor > input.invoiceTotalMinor) {
    throw new RangeError("Commission collection does not match the invoice balance");
  }
  const paidAfter = input.collectedBeforeMinor + input.collectedNowMinor;
  const targetEligible = paidAfter === input.invoiceTotalMinor
    ? input.eligibleInvoiceMinor
    : roundRatioHalfUp(input.eligibleInvoiceMinor * paidAfter, input.invoiceTotalMinor);
  const eligibleBasisMinor = targetEligible - input.eligiblePreviouslyRecordedMinor;
  if (eligibleBasisMinor < 0n) throw new RangeError("Recorded eligible collections exceed the invoice basis");
  const cumulativeCommission = roundRatioHalfUp(targetEligible * BigInt(input.rateBasisPoints), 10_000n);
  const commissionPreviouslyRecordedMinor = input.commissionPreviouslyRecordedMinor ?? roundRatioHalfUp(
    input.eligiblePreviouslyRecordedMinor * BigInt(input.rateBasisPoints), 10_000n,
  );
  const commissionMinor = cumulativeCommission - commissionPreviouslyRecordedMinor;
  if (commissionMinor < 0n) throw new RangeError("Recorded commission exceeds the cumulative commission basis");
  return {
    eligibleBasisMinor,
    commissionMinor,
  };
}

export function calculateRefundCommissionAdjustment(input: {
  eligibleInvoiceMinor: bigint;
  invoiceTotalMinor: bigint;
  refundedBeforeMinor: bigint;
  refundNowMinor: bigint;
  commissionAdjustmentPreviouslyMinor?: bigint;
  rateBasisPoints: number;
}): { eligibleBasisMinor: bigint; commissionAdjustmentMinor: bigint } {
  assertRate(input.rateBasisPoints);
  assertMinorUnits(input.eligibleInvoiceMinor);
  assertMinorUnits(input.invoiceTotalMinor);
  assertMinorUnits(input.refundedBeforeMinor);
  assertMinorUnits(input.refundNowMinor);
  assertMinorUnits(input.commissionAdjustmentPreviouslyMinor ?? 0n);
  if (input.invoiceTotalMinor === 0n || input.eligibleInvoiceMinor > input.invoiceTotalMinor ||
      input.refundedBeforeMinor + input.refundNowMinor > input.invoiceTotalMinor) {
    throw new RangeError("Refund adjustment does not match the invoice balance");
  }
  const refundedAfter = input.refundedBeforeMinor + input.refundNowMinor;
  const targetEligible = refundedAfter === input.invoiceTotalMinor
    ? input.eligibleInvoiceMinor
    : roundRatioHalfUp(input.eligibleInvoiceMinor * refundedAfter, input.invoiceTotalMinor);
  const eligibleBasisMinor = targetEligible - roundRatioHalfUp(
    input.eligibleInvoiceMinor * input.refundedBeforeMinor,
    input.invoiceTotalMinor,
  );
  const cumulativeCommissionAdjustment = roundRatioHalfUp(
    roundRatioHalfUp(input.eligibleInvoiceMinor * refundedAfter, input.invoiceTotalMinor) * BigInt(input.rateBasisPoints),
    10_000n,
  );
  const commissionAdjustmentPreviouslyMinor = input.commissionAdjustmentPreviouslyMinor ?? roundRatioHalfUp(
    roundRatioHalfUp(input.eligibleInvoiceMinor * input.refundedBeforeMinor, input.invoiceTotalMinor) * BigInt(input.rateBasisPoints),
    10_000n,
  );
  const commissionAdjustmentMinor = cumulativeCommissionAdjustment - commissionAdjustmentPreviouslyMinor;
  if (commissionAdjustmentMinor < 0n) throw new RangeError("Recorded refund commission adjustment exceeds the cumulative refund basis");
  return {
    eligibleBasisMinor,
    commissionAdjustmentMinor,
  };
}
