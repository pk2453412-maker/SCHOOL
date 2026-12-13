export interface IncomeClassificationInput {
  categoryCode: string;
  isRestrictedGrantOrDonation: boolean;
  isInterAccountTransfer: boolean;
}

export function assertValidIncomeRecordPolicy(input: IncomeClassificationInput): {
  classification: "RESTRICTED_GRANT" | "UNRESTRICTED_INCOME";
} {
  if (input.isInterAccountTransfer) {
    throw new Error("Bank transfers between school accounts must be recorded as contra transfers, not income");
  }
  return {
    classification: input.isRestrictedGrantOrDonation ? "RESTRICTED_GRANT" : "UNRESTRICTED_INCOME",
  };
}
