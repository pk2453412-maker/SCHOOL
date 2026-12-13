import { canTransitionLessonPlanStatus } from "../policies/index";
import type { LessonPlanStatus } from "../types/index";

export function resolveLessonPlanNextStatus(input: {
  currentStatus: LessonPlanStatus;
  requestedAction: "SAVE_DRAFT" | "SUBMIT" | "REQUEST_CHANGES" | "APPROVE" | "COMPLETE" | "RESCHEDULE";
  approvalWorkflowEnabled: boolean;
}): LessonPlanStatus {
  let target: LessonPlanStatus;
  switch (input.requestedAction) {
    case "SAVE_DRAFT":
      target = "DRAFT";
      break;
    case "SUBMIT":
      target = input.approvalWorkflowEnabled ? "SUBMITTED" : "APPROVED";
      break;
    case "REQUEST_CHANGES":
      target = "CHANGES_REQUESTED";
      break;
    case "APPROVE":
      target = "APPROVED";
      break;
    case "COMPLETE":
      target = "COMPLETED";
      break;
    case "RESCHEDULE":
      target = "RESCHEDULED";
      break;
  }
  if (!canTransitionLessonPlanStatus(input.currentStatus, target)) {
    throw new Error(`Invalid lesson plan transition from ${input.currentStatus} to ${target}.`);
  }
  return target;
}
