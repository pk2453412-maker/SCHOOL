import type { CurrencyCode, FeeFrequency } from "../types/index";
import { assertMatchingSchoolCurrency } from "../money";

export * from "./spreadsheet";
export * from "./crypto";

export interface SchoolFinancePolicyConfig {
  schoolCurrency: CurrencyCode;
  accountingBasis: "ACCRUAL" | "CASH";
  allowBackdatedPostingInReopenedPeriod: boolean;
  treatSecurityDepositsAsLiability: boolean;
  treatAdvanceFeesAsLiability: boolean;
  compoundLateFees: boolean;
}

export function defaultSchoolFinancePolicy(currency: CurrencyCode = "INR"): SchoolFinancePolicyConfig {
  return {
    schoolCurrency: currency,
    accountingBasis: "ACCRUAL",
    allowBackdatedPostingInReopenedPeriod: true,
    treatSecurityDepositsAsLiability: true,
    treatAdvanceFeesAsLiability: true,
    compoundLateFees: false,
  };
}

export function assertSingleSchoolCurrencyPolicy(
  policy: SchoolFinancePolicyConfig,
  transactionCurrency: string,
  operation: string,
): CurrencyCode {
  return assertMatchingSchoolCurrency(policy.schoolCurrency, transactionCurrency, operation);
}

export function assertStudentCategoryEligibility(input: {
  isOptional: boolean;
  isStudentOptedIn: boolean;
  categoryCode: string;
}): void {
  if (input.isOptional && !input.isStudentOptedIn) {
    throw new Error(`Optional fee category ${input.categoryCode} cannot be billed without student opt-in`);
  }
}

export function assertSafeLateFeePolicy(input: {
  policyApprovedForCompounding: boolean;
  compoundsPenalty: boolean;
  retroactive: boolean;
  retroactiveReviewed: boolean;
}): void {
  if (input.compoundsPenalty && !input.policyApprovedForCompounding) {
    throw new Error("Compounding late fee penalties require an explicitly reviewed lawful school policy");
  }
  if (input.retroactive && !input.retroactiveReviewed) {
    throw new Error("New late fee penalty rules cannot be applied retroactively without authorized review");
  }
}

export function isRecurringFeeFrequency(frequency: FeeFrequency): boolean {
  return frequency !== "ONE_TIME";
}
