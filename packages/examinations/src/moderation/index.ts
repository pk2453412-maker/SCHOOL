/** Validates bounded grace marks / moderation requests preserving original obtained marks. */
export function validateGraceMarksApplication(input: {
  originalObtainedMarks: number;
  proposedGraceMarks: number;
  subjectMaxMarks: number;
  policyMaxGracePerSubject: number;
  reason: string;
}): { effectiveObtainedMarks: number; appliedGraceMarks: number } {
  if (!input.reason || input.reason.trim().length < 5) {
    throw new Error("A documented reason is required for grace marks or moderation");
  }
  if (input.proposedGraceMarks < 0) {
    throw new RangeError("Grace marks cannot be negative");
  }
  if (input.proposedGraceMarks > input.policyMaxGracePerSubject) {
    throw new RangeError(
      `Requested grace marks (${input.proposedGraceMarks}) exceed policy limit (${input.policyMaxGracePerSubject})`,
    );
  }
  if (input.originalObtainedMarks + input.proposedGraceMarks > input.subjectMaxMarks) {
    throw new RangeError("Moderated marks with grace cannot exceed subject maximum marks");
  }
  return {
    effectiveObtainedMarks: input.originalObtainedMarks + input.proposedGraceMarks,
    appliedGraceMarks: input.proposedGraceMarks,
  };
}
