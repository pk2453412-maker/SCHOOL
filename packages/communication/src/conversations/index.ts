import type { CommConversationStatus } from "../types/index.js";

const VALID_CONVERSATION_TRANSITIONS: Record<CommConversationStatus, readonly CommConversationStatus[]> = {
  OPEN: ["WAITING_REPLY", "PENDING_INTERNAL", "RESOLVED", "CLOSED"],
  WAITING_REPLY: ["OPEN", "PENDING_INTERNAL", "RESOLVED", "CLOSED"],
  PENDING_INTERNAL: ["OPEN", "WAITING_REPLY", "RESOLVED", "CLOSED"],
  RESOLVED: ["OPEN", "CLOSED"],
  CLOSED: ["OPEN"],
};

export function assertValidConversationTransition(
  from: CommConversationStatus,
  to: CommConversationStatus,
): void {
  if (!VALID_CONVERSATION_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid conversation status transition from ${from} to ${to}.`);
  }
}

export function evaluateDirectMessageSupervision(input: {
  senderRole: string;
  recipientCategory: "GUARDIAN" | "STUDENT" | "STAFF";
  schoolAllowsUnsupervisedTeacherStudentDm?: boolean;
}): { allowed: boolean; reason: string } {
  if (
    input.senderRole === "TEACHER" &&
    input.recipientCategory === "STUDENT" &&
    !input.schoolAllowsUnsupervisedTeacherStudentDm
  ) {
    return {
      allowed: false,
      reason:
        "Direct private teacher-to-student messaging requires an approved supervised classroom/guardian policy.",
    };
  }
  return { allowed: true, reason: "Direct message policy satisfied." };
}
