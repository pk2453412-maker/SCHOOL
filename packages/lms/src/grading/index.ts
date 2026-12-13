import { sanitizeLmsRichText } from "../lessons/index";
import { toHundredths } from "../rubrics/index";

/**
 * Deterministic proportionality conversion from an LMS score (hundredths) to a Phase 22
 * internal AssessmentComponent max marks using exact integer arithmetic and nearest rounding.
 */
export function convertScoreToAssessmentComponent(input: {
  obtainedMarksHundredths: number;
  sourceMaxMarksHundredths: number;
  targetComponentMaxMarksHundredths: number;
}): { convertedHundredths: number; cappedAtMax: boolean } {
  if (input.sourceMaxMarksHundredths <= 0 || input.targetComponentMaxMarksHundredths <= 0) {
    throw new Error("Both source and target maximum marks must be positive.");
  }
  const safeObtained = Math.max(0, Math.min(input.sourceMaxMarksHundredths, input.obtainedMarksHundredths));
  const scaled = Math.round(
    (safeObtained * input.targetComponentMaxMarksHundredths) / input.sourceMaxMarksHundredths,
  );
  const capped = Math.min(input.targetComponentMaxMarksHundredths, Math.max(0, scaled));
  return {
    convertedHundredths: capped,
    cappedAtMax: capped === input.targetComponentMaxMarksHundredths && scaled >= input.targetComponentMaxMarksHundredths,
  };
}

export function validateAssignmentMarks(obtainedMarks: number, maxMarks: number): number {
  const obtained = toHundredths(obtainedMarks);
  const max = toHundredths(maxMarks);
  if (obtained < 0 || obtained > max) {
    throw new Error(`Assigned marks (${obtainedMarks}) must be between 0 and ${maxMarks}.`);
  }
  return obtained;
}

export function sanitizeTeacherFeedback(text: string | null | undefined): string {
  return sanitizeLmsRichText(text).slice(0, 5000);
}
