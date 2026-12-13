import type { LeaveLifecycleStatus } from "../types/index";

export const ALLOWED_LEAVE_TRANSITIONS: Record<LeaveLifecycleStatus, readonly LeaveLifecycleStatus[]> = {
  DRAFT: ["SUBMITTED", "PENDING_APPROVAL", "WITHDRAWN"],
  SUBMITTED: ["PENDING_APPROVAL", "APPROVED", "REJECTED", "CHANGES_REQUESTED", "WITHDRAWN"],
  PENDING_APPROVAL: ["APPROVED", "REJECTED", "CHANGES_REQUESTED", "WITHDRAWN"],
  CHANGES_REQUESTED: ["SUBMITTED", "PENDING_APPROVAL", "WITHDRAWN"],
  APPROVED: ["CANCELLATION_REQUESTED", "CANCELLED", "COMPLETED"],
  REJECTED: [],
  WITHDRAWN: [],
  CANCELLATION_REQUESTED: ["CANCELLED", "APPROVED"],
  CANCELLED: [],
  COMPLETED: [],
};

export function assertValidLeaveTransition(from: LeaveLifecycleStatus, to: LeaveLifecycleStatus): void {
  if (!(ALLOWED_LEAVE_TRANSITIONS[from] ?? []).includes(to)) {
    throw new Error(`Invalid leave state transition from ${from} to ${to}.`);
  }
}

export function assertSeparationOfDutiesApproval(params: {
  applicantUserId: string;
  approverUserId: string;
  allowSelfApproval: boolean;
}): void {
  if (!params.allowSelfApproval && params.applicantUserId === params.approverUserId) {
    throw new Error("Self-approval of your own leave application is blocked by leave policy.");
  }
}
