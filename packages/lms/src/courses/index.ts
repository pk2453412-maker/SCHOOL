import { canTransitionContentStatus } from "../policies/index";
import type { LmsContentStatus } from "../types/index";

export interface CourseCopyDescriptor {
  sourceCourseId: string;
  targetAcademicSessionId: string;
  title: string;
  status: "DRAFT";
  copiedAtIso: string;
}

export function validateCourseStatusTransition(from: LmsContentStatus, to: LmsContentStatus): void {
  if (!canTransitionContentStatus(from, to)) {
    throw new Error(`Invalid course status transition from ${from} to ${to}.`);
  }
}

export function buildIndependentCourseCopy(input: {
  sourceCourseId: string;
  sourceTitle: string;
  targetAcademicSessionId: string;
  now?: Date;
}): CourseCopyDescriptor {
  return {
    sourceCourseId: input.sourceCourseId,
    targetAcademicSessionId: input.targetAcademicSessionId,
    title: `${input.sourceTitle.trim()} (Copy)`.slice(0, 200),
    status: "DRAFT",
    copiedAtIso: (input.now ?? new Date()).toISOString(),
  };
}
