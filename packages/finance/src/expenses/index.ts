import type { FinanceApprovalStatus } from "../types/index";

export interface ExpenseApprovalPolicyRule {
  singleLevelThresholdMinor: bigint;
  multiLevelThresholdMinor: bigint;
  allowSelfApproval: boolean;
}

export function determineRequiredExpenseApprovalLevels(
  amountMinor: bigint,
  policy: ExpenseApprovalPolicyRule = {
    singleLevelThresholdMinor: 25_000_00n,
    multiLevelThresholdMinor: 100_000_00n,
    allowSelfApproval: false,
  },
): 1 | 2 {
  if (amountMinor >= policy.multiLevelThresholdMinor || amountMinor > policy.singleLevelThresholdMinor) {
    return 2;
  }
  return 1;
}

export function assertExpenseApprovalAllowed(input: {
  submittedByUserId: string;
  approverUserId: string;
  currentStatus: FinanceApprovalStatus;
  allowSelfApproval?: boolean;
}): void {
  if (!input.allowSelfApproval && input.submittedByUserId === input.approverUserId) {
    throw new Error("Expense submitter cannot self-approve their own expense record");
  }
  if (input.currentStatus !== "PENDING" && input.currentStatus !== "CHANGES_REQUESTED") {
    throw new Error(`Expense approval decision cannot be applied while status is ${input.currentStatus}`);
  }
}

export function assertExpenseApprovedBeforePayment(input: {
  approvalStatus: FinanceApprovalStatus;
  paymentStatus: string;
}): void {
  if (input.approvalStatus !== "APPROVED") {
    throw new Error("Expense must obtain authorized approval before payment disbursement can be recorded");
  }
  if (input.paymentStatus === "PAID") {
    throw new Error("Expense has already been marked PAID");
  }
}
