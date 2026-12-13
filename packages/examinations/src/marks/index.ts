import type { ExamAttendanceStatus, MarksSubmissionStatus } from "../types/index";

export type MarksStudentEnrollmentScope = {
  branchId: string;
  academicSessionId: string;
  className: string;
  sectionName: string | null;
};

export type MarksTeacherAssignmentScope = {
  sectionNames: readonly string[];
  teachingGroupId: string | null;
};

function normalizeScopeName(value: string | null): string | null {
  const normalized = value?.trim().toLocaleLowerCase() ?? "";
  return normalized || null;
}

export function isStudentWithinMarksAssignmentScope(input: {
  enrollment: MarksStudentEnrollmentScope;
  branchId: string;
  academicSessionId: string;
  className: string;
  assignmentScopes: readonly MarksTeacherAssignmentScope[];
  teachingGroupIds: ReadonlySet<string>;
}): boolean {
  const enrollmentClass = normalizeScopeName(input.enrollment.className);
  if (
    input.enrollment.branchId !== input.branchId ||
    input.enrollment.academicSessionId !== input.academicSessionId ||
    enrollmentClass !== normalizeScopeName(input.className)
  ) {
    return false;
  }

  const studentSection = normalizeScopeName(input.enrollment.sectionName);
  return input.assignmentScopes.some((assignment) => {
    const sectionMatches =
      assignment.sectionNames.length === 0 ||
      (studentSection !== null &&
        assignment.sectionNames.some(
          (sectionName) => normalizeScopeName(sectionName) === studentSection,
        ));
    const groupMatches =
      assignment.teachingGroupId === null || input.teachingGroupIds.has(assignment.teachingGroupId);
    return sectionMatches && groupMatches;
  });
}

/**
 * Validates server-side marks entry input.
 * Rejects obtained > maxMarks, invalid negative values, edits against locked submissions,
 * and distinguishes missing (`null`) from numerical `0`.
 */
export function validateMarksEntryMutation(input: {
  obtainedMarks: number | null;
  maxMarks: number;
  allowNegative: boolean;
  attendanceStatus: ExamAttendanceStatus;
  isEntryLocked: boolean;
  submissionStatus: MarksSubmissionStatus;
}): void {
  if (
    input.isEntryLocked ||
    input.submissionStatus === "LOCKED" ||
    input.submissionStatus === "APPROVED" ||
    input.submissionStatus === "SUBMITTED" ||
    input.submissionStatus === "UNDER_REVIEW"
  ) {
    throw new Error(
      "Locked, approved, submitted, or under-review marks entries cannot be directly edited; use the review or correction workflow",
    );
  }
  if (input.obtainedMarks === null) {
    return;
  }
  if (!Number.isFinite(input.obtainedMarks)) {
    throw new RangeError("Obtained marks must be a finite numeric value");
  }
  if (!input.allowNegative && input.obtainedMarks < 0) {
    throw new RangeError(
      "Negative marks are rejected unless explicitly permitted by component policy",
    );
  }
  if (input.obtainedMarks > input.maxMarks) {
    throw new RangeError(
      `Obtained marks (${input.obtainedMarks}) cannot exceed component maximum (${input.maxMarks})`,
    );
  }
  if (input.attendanceStatus === "EXEMPTED" || input.attendanceStatus === "DEFERRED") {
    throw new Error(
      `Cannot assign numeric marks when attendance status is ${input.attendanceStatus}`,
    );
  }
}

const ALLOWED_SUBMISSION_TRANSITIONS: Record<
  MarksSubmissionStatus,
  readonly MarksSubmissionStatus[]
> = {
  DRAFT: ["SUBMITTED"],
  SUBMITTED: ["UNDER_REVIEW", "CHANGES_REQUESTED", "APPROVED", "DRAFT"],
  UNDER_REVIEW: ["CHANGES_REQUESTED", "APPROVED"],
  CHANGES_REQUESTED: ["DRAFT", "SUBMITTED"],
  APPROVED: ["LOCKED", "REOPENED"],
  LOCKED: ["REOPENED"],
  REOPENED: ["DRAFT", "SUBMITTED"],
};

export function assertValidMarksSubmissionTransition(
  from: MarksSubmissionStatus,
  to: MarksSubmissionStatus,
): void {
  if (from === to) return;
  if (!ALLOWED_SUBMISSION_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid marks submission transition: ${from} -> ${to}`);
  }
}
