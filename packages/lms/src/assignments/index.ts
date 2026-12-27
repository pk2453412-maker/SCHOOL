import { canTransitionAssignmentStatus } from "../policies/index";
import type { AssignmentLifecycleStatus } from "../types/index";

export type SubmissionTimingClassification =
  "ON_TIME" | "GRACE_PERIOD" | "LATE_ALLOWED" | "REJECTED_PAST_DEADLINE" | "EXCUSED_EXCEPTION";

export function classifySubmissionTiming(input: {
  submittedAt: Date;
  dueAt: Date;
  extendedDueAt?: Date | null;
  gracePeriodMinutes: number;
  allowLateSubmission: boolean;
  isExcused?: boolean;
}): SubmissionTimingClassification {
  if (input.isExcused) return "EXCUSED_EXCEPTION";
  const effectiveDue =
    input.extendedDueAt && input.extendedDueAt > input.dueAt ? input.extendedDueAt : input.dueAt;
  if (input.submittedAt <= effectiveDue) {
    return "ON_TIME";
  }
  const graceEnd = new Date(
    effectiveDue.getTime() + Math.max(0, input.gracePeriodMinutes) * 60_000,
  );
  if (input.submittedAt <= graceEnd) {
    return "GRACE_PERIOD";
  }
  return input.allowLateSubmission ? "LATE_ALLOWED" : "REJECTED_PAST_DEADLINE";
}

export function validateAssignmentLifecycleTransition(
  from: AssignmentLifecycleStatus,
  to: AssignmentLifecycleStatus,
): void {
  if (!canTransitionAssignmentStatus(from, to)) {
    throw new Error(`Invalid assignment status transition from ${from} to ${to}.`);
  }
}

export function isStudentInAssignmentAudience(input: {
  classroomId: string | null;
  studentId: string;
  audiences: readonly {
    audienceType: string;
    targetId: string | null;
    studentIdsJson: unknown;
  }[];
}): boolean {
  if (!input.classroomId) return false;
  return input.audiences.some((audience) => {
    if (audience.targetId !== input.classroomId) return false;
    if (audience.audienceType === "CLASSROOM") return true;
    if (audience.audienceType !== "SELECTED_STUDENTS" || !Array.isArray(audience.studentIdsJson))
      return false;
    return audience.studentIdsJson.some((studentId) => studentId === input.studentId);
  });
}

export function studentAssignmentDeadline(
  assignment: {
    dueAt: Date;
    classroomId: string | null;
    audiences: readonly {
      audienceType: string;
      targetId: string | null;
      studentIdsJson: unknown;
      extendedDueAt?: Date | null;
    }[];
  },
  studentId: string,
) {
  let dueAt = assignment.dueAt;
  for (const audience of assignment.audiences) {
    if (
      audience.extendedDueAt &&
      audience.extendedDueAt > dueAt &&
      isStudentInAssignmentAudience({
        classroomId: assignment.classroomId,
        studentId,
        audiences: [audience],
      })
    ) {
      dueAt = audience.extendedDueAt;
    }
  }
  return dueAt;
}

export function syncAssignmentAudienceIds(input: {
  existingStudentIds: readonly string[];
  eligibleStudentIds: readonly string[];
  explicitAudienceIds?: readonly string[];
  includeNewlyAdmitted: boolean;
}): string[] {
  if (input.explicitAudienceIds && input.explicitAudienceIds.length > 0) {
    const eligibleSet = new Set(input.eligibleStudentIds);
    return [...new Set(input.explicitAudienceIds.filter((id) => eligibleSet.has(id)))];
  }
  if (!input.includeNewlyAdmitted && input.existingStudentIds.length > 0) {
    const eligibleSet = new Set(input.eligibleStudentIds);
    return [...new Set(input.existingStudentIds.filter((id) => eligibleSet.has(id)))];
  }
  return [...new Set([...input.existingStudentIds, ...input.eligibleStudentIds])];
}
