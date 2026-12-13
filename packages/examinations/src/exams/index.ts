import type { ExaminationLifecycleStatus } from "../types/index";

const ALLOWED_EXAM_TRANSITIONS: Record<ExaminationLifecycleStatus, readonly ExaminationLifecycleStatus[]> = {
  DRAFT: ["CONFIGURED", "CANCELLED"],
  CONFIGURED: ["SCHEDULED", "MARKS_ENTRY", "CANCELLED"],
  SCHEDULED: ["SCHEDULE_PUBLISHED", "CONFIGURED", "CANCELLED"],
  SCHEDULE_PUBLISHED: ["IN_PROGRESS", "MARKS_ENTRY", "SCHEDULED", "CANCELLED"],
  IN_PROGRESS: ["MARKS_ENTRY", "CANCELLED"],
  MARKS_ENTRY: ["MARKS_REVIEW", "RESULT_CALCULATED", "CANCELLED"],
  MARKS_REVIEW: ["MARKS_ENTRY", "RESULT_CALCULATED"],
  RESULT_CALCULATED: ["RESULT_APPROVED", "MARKS_REVIEW", "MARKS_ENTRY"],
  RESULT_APPROVED: ["RESULT_PUBLISHED", "RESULT_CALCULATED"],
  RESULT_PUBLISHED: ["COMPLETED", "RESULT_APPROVED"],
  COMPLETED: ["ARCHIVED"],
  CANCELLED: ["ARCHIVED"],
  ARCHIVED: [],
};

/** Validates an explicit examination lifecycle transition; never skips approval before publication. */
export function assertValidExamLifecycleTransition(
  from: ExaminationLifecycleStatus,
  to: ExaminationLifecycleStatus,
): void {
  if (from === to) return;
  if (!ALLOWED_EXAM_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid examination lifecycle transition: ${from} -> ${to}`);
  }
}
