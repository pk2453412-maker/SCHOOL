import type { ExamAttendanceStatus } from "../types/index";

/**
 * Resolves how an examination attendance status affects marks eligibility.
 * Absent candidates are never silently assigned numerical 0 unless explicitly enabled by school policy.
 */
export function interpretExamAttendanceForScoring(input: {
  attendanceStatus: ExamAttendanceStatus;
  obtainedMarks: number | null;
  absentScoredZeroPolicy: boolean;
}): { effectiveObtainedMarks: number | null; missingCompulsory: boolean; excludedFromDenominator: boolean } {
  if (input.attendanceStatus === "EXEMPTED") {
    return { effectiveObtainedMarks: null, missingCompulsory: false, excludedFromDenominator: true };
  }
  if (input.attendanceStatus === "DEFERRED") {
    return { effectiveObtainedMarks: null, missingCompulsory: true, excludedFromDenominator: false };
  }
  if (input.attendanceStatus === "ABSENT") {
    return {
      effectiveObtainedMarks: input.absentScoredZeroPolicy ? 0 : null,
      missingCompulsory: !input.absentScoredZeroPolicy,
      excludedFromDenominator: false,
    };
  }
  if (input.attendanceStatus === "NOT_MARKED" || input.obtainedMarks === null) {
    return { effectiveObtainedMarks: null, missingCompulsory: true, excludedFromDenominator: false };
  }
  return {
    effectiveObtainedMarks: input.obtainedMarks,
    missingCompulsory: false,
    excludedFromDenominator: false,
  };
}
