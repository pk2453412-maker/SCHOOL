import crypto from "node:crypto";

export function buildApprovalActionSnapshotHash(input: {
  schoolId: string;
  executionId: string;
  nodeKey: string;
  proposedAction: Record<string, unknown>;
}): string {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        schoolId: input.schoolId,
        executionId: input.executionId,
        nodeKey: input.nodeKey,
        proposedAction: input.proposedAction,
      }),
    )
    .digest("hex");
}

export function assertApproverAuthorizedForRequest(input: {
  approverUserId: string;
  workflowCreatorUserId?: string | null;
  triggerInitiatorUserId?: string | null;
  approverRoles: string[];
  requiredRole?: string | null;
  requiredEmployeeId?: string | null;
  approverEmployeeId?: string | null;
  allowSelfApproval?: boolean;
}): void {
  if (
    !input.allowSelfApproval &&
    ((input.workflowCreatorUserId && input.approverUserId === input.workflowCreatorUserId) ||
      (input.triggerInitiatorUserId && input.approverUserId === input.triggerInitiatorUserId))
  ) {
    throw new Error(
      "SEPARATION_OF_DUTIES: Triggering user or author cannot self-approve sensitive automation steps.",
    );
  }

  if (
    input.requiredEmployeeId &&
    input.approverEmployeeId !== input.requiredEmployeeId
  ) {
    throw new Error("Approval request is restricted to a designated employee.");
  }

  if (
    input.requiredRole &&
    !input.approverRoles.includes(input.requiredRole) &&
    !input.approverRoles.includes("SCHOOL_OWNER")
  ) {
    throw new Error(`Approver lacks required role "${input.requiredRole}".`);
  }
}

export function resolveApprovalThresholdOutcome(input: {
  decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";
  currentApprovalsAfterVote: number;
  requiredApprovals: number;
}): { nextStatus: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "PENDING"; resumeBranch: "approved" | "rejected" | null } {
  if (input.decision === "REJECTED") {
    return { nextStatus: "REJECTED", resumeBranch: "rejected" };
  }
  if (input.decision === "CHANGES_REQUESTED") {
    return { nextStatus: "CHANGES_REQUESTED", resumeBranch: null };
  }
  if (input.currentApprovalsAfterVote >= Math.max(1, input.requiredApprovals)) {
    return { nextStatus: "APPROVED", resumeBranch: "approved" };
  }
  return { nextStatus: "PENDING", resumeBranch: null };
}
