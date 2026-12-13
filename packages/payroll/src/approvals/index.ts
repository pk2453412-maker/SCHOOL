import type { PayrollRunStatus } from "../types/index";

export interface PayrollApprovalActorInput {
  preparedByUserId: string;
  reviewedByUserId?: string | null;
  approverUserId: string;
  expectedSnapshotHash: string;
  currentSnapshotHash: string;
  hasReviewRequiredEntries: boolean;
  statutoryUnconfiguredBlocked: boolean;
  currentStatus: PayrollRunStatus;
}

export function approvePayrollRun(input: PayrollApprovalActorInput): {
  approved: true;
  snapshotHash: string;
} {
  if (input.currentStatus !== "PENDING_APPROVAL" && input.currentStatus !== "REVIEW_REQUIRED") {
    throw new Error(`Payroll run cannot be approved while status is ${input.currentStatus}`);
  }
  if (input.statutoryUnconfiguredBlocked) {
    throw new Error(
      "Payroll approval blocked: statutory configuration is unconfigured/unreviewed for one or more entries",
    );
  }
  if (input.hasReviewRequiredEntries) {
    throw new Error(
      "Payroll approval blocked: unresolved exceptions or negative net pay require review first",
    );
  }
  if (input.expectedSnapshotHash !== input.currentSnapshotHash) {
    throw new Error(
      "Payroll snapshot hash mismatch: calculation changed after preparation and requires fresh review",
    );
  }
  if (input.preparedByUserId === input.approverUserId) {
    throw new Error("Separation of duties violation: payroll preparer cannot approve the same payroll run");
  }
  if (input.reviewedByUserId && input.reviewedByUserId === input.approverUserId) {
    throw new Error("Separation of duties violation: reviewer cannot finalize executive approval for the same run");
  }
  return {
    approved: true,
    snapshotHash: input.currentSnapshotHash,
  };
}

export function assertCanDisburse(input: {
  runStatus: PayrollRunStatus;
  approvedSnapshotHash: string | null;
  currentSnapshotHash: string;
  approverUserId: string | null;
  paymentAuthorizerUserId: string;
  enforceDistinctPaymentAuthorizer?: boolean;
}): void {
  if (input.runStatus !== "POSTED" && input.runStatus !== "PARTIALLY_PAID") {
    throw new Error(
      `Salary disbursement blocked: payroll run must be POSTED to general ledger first (current: ${input.runStatus})`,
    );
  }
  if (!input.approvedSnapshotHash || input.approvedSnapshotHash !== input.currentSnapshotHash) {
    throw new Error("Disbursement blocked: approved payroll snapshot immutability check failed");
  }
  if (input.enforceDistinctPaymentAuthorizer && input.approverUserId === input.paymentAuthorizerUserId) {
    throw new Error("Separation of duties: payroll approver cannot unilaterally authorize payment release");
  }
}
