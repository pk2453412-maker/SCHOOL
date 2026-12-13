import { minBigInt } from "../money";

export type ScholarshipFundingModel = "EXTERNAL_SPONSOR_FUNDED" | "INTERNAL_INSTITUTION_WAIVER";

export interface ScholarshipAwardEvaluation {
  scholarshipId: string;
  fundingModel: ScholarshipFundingModel;
  recognizedAsCash: boolean;
  approvedAwardMinor: bigint;
  appliedToInvoiceMinor: bigint;
  sponsorReceivableMinor: bigint;
}

export function evaluateScholarshipAward(input: {
  scholarshipId: string;
  fundingSource: string;
  approvedAmountMinor: bigint;
  eligibleFeeMinor: bigint;
  sponsorFundsReceivedMinor: bigint;
  isInternalWaiver?: boolean;
}): ScholarshipAwardEvaluation {
  if (input.approvedAmountMinor < 0n || input.eligibleFeeMinor < 0n) {
    throw new RangeError("Scholarship amounts cannot be negative");
  }
  const applied = minBigInt(input.approvedAmountMinor, input.eligibleFeeMinor);
  const fundingModel: ScholarshipFundingModel = input.isInternalWaiver
    ? "INTERNAL_INSTITUTION_WAIVER"
    : "EXTERNAL_SPONSOR_FUNDED";

  // External promised scholarships remain sponsor receivables until actual sponsor funds arrive;
  // never treat an unreceived external scholarship promise as received cash.
  const sponsorReceivableMinor =
    fundingModel === "EXTERNAL_SPONSOR_FUNDED" && applied > input.sponsorFundsReceivedMinor
      ? applied - input.sponsorFundsReceivedMinor
      : 0n;

  return {
    scholarshipId: input.scholarshipId,
    fundingModel,
    recognizedAsCash: input.sponsorFundsReceivedMinor >= applied && applied > 0n,
    approvedAwardMinor: input.approvedAmountMinor,
    appliedToInvoiceMinor: applied,
    sponsorReceivableMinor,
  };
}
