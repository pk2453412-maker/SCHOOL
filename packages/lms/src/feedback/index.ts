import { sanitizeTeacherFeedback } from "../grading/index";

export function isFeedbackVisibleToStudent(input: {
  isPublished: boolean;
  publishFeedbackImmediately: boolean;
  submissionStatus: string;
}): boolean {
  if (input.isPublished) return true;
  return input.publishFeedbackImmediately && input.submissionStatus === "GRADED";
}

export function formatPublishedFeedback(text: string | null | undefined, isVisible: boolean): string | null {
  if (!isVisible) return null;
  const cleaned = sanitizeTeacherFeedback(text);
  return cleaned || null;
}
