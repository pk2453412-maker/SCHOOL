import { toHundredths } from "../rubrics/index";
import type { ServerQuestionWithKey } from "../types/index";

/**
 * Computes the server-authoritative quiz attempt deadline using startedAt, durationSeconds,
 * optional approved extra-time accommodation, and the quiz window closing timestamp.
 * Browser refreshes or multiple tabs cannot reset this timestamp.
 */
export function computeQuizAttemptDeadline(input: {
  startedAt: Date;
  durationMinutes: number;
  extraTimeSeconds: number;
  quizAvailableUntil: Date;
}): Date {
  const durationMs = (Math.max(1, input.durationMinutes) * 60 + Math.max(0, input.extraTimeSeconds)) * 1000;
  const rawDeadline = new Date(input.startedAt.getTime() + durationMs);
  return rawDeadline < input.quizAvailableUntil ? rawDeadline : input.quizAvailableUntil;
}

export function isQuizDeadlineExpired(input: {
  now: Date;
  deadlineAt: Date;
  graceSeconds?: number;
}): boolean {
  const toleranceMs = Math.max(0, input.graceSeconds ?? 5) * 1000;
  return input.now.getTime() > input.deadlineAt.getTime() + toleranceMs;
}

export interface QuizAnswerEvaluationResult {
  requiresManualReview: boolean;
  isCorrect: boolean | null;
  awardedMarksHundredths: number;
}

export function gradeQuizObjectiveQuestion(input: {
  question: ServerQuestionWithKey;
  selectedOptionIds: readonly string[];
  textResponse?: string | null;
  numericResponse?: number | null;
  allowPartialCredit: boolean;
  enableNegativeMarking: boolean;
}): QuizAnswerEvaluationResult {
  const { question } = input;
  const maxMarks = Math.max(0, question.marksHundredths);
  const penalty = input.enableNegativeMarking ? Math.max(0, question.negativeMarksHundredths) : 0;

  if (question.questionType === "SHORT_ANSWER" || question.questionType === "LONG_ANSWER" || question.questionType === "MATCHING") {
    return { requiresManualReview: true, isCorrect: null, awardedMarksHundredths: 0 };
  }

  if (question.questionType === "SINGLE_CHOICE_MCQ" || question.questionType === "TRUE_FALSE") {
    if (input.selectedOptionIds.length === 0) {
      return { requiresManualReview: false, isCorrect: null, awardedMarksHundredths: 0 };
    }
    const correctSet = new Set(question.correctOptionIds);
    const chosen = input.selectedOptionIds[0] ?? "";
    const exact = input.selectedOptionIds.length === 1 && correctSet.has(chosen);
    return {
      requiresManualReview: false,
      isCorrect: exact,
      awardedMarksHundredths: exact ? maxMarks : penalty > 0 ? -penalty : 0,
    };
  }

  if (question.questionType === "MULTIPLE_CHOICE_MCQ") {
    if (input.selectedOptionIds.length === 0) {
      return { requiresManualReview: false, isCorrect: null, awardedMarksHundredths: 0 };
    }
    const correctSet = new Set(question.correctOptionIds);
    const selectedSet = new Set(input.selectedOptionIds);
    const hasWrong = [...selectedSet].some((id) => !correctSet.has(id));
    const exact = !hasWrong && selectedSet.size === correctSet.size;
    if (exact) {
      return { requiresManualReview: false, isCorrect: true, awardedMarksHundredths: maxMarks };
    }
    if (input.allowPartialCredit && !hasWrong && selectedSet.size > 0 && correctSet.size > 0) {
      const partial = Math.round((maxMarks * selectedSet.size) / correctSet.size);
      return { requiresManualReview: false, isCorrect: false, awardedMarksHundredths: partial };
    }
    return {
      requiresManualReview: false,
      isCorrect: false,
      awardedMarksHundredths: penalty > 0 ? -penalty : 0,
    };
  }

  if (question.questionType === "NUMERIC") {
    if (input.numericResponse === null || input.numericResponse === undefined) {
      return { requiresManualReview: false, isCorrect: null, awardedMarksHundredths: 0 };
    }
    if (question.numericAnswerHundredths === null) {
      return { requiresManualReview: true, isCorrect: null, awardedMarksHundredths: 0 };
    }
    const respHundredths = toHundredths(input.numericResponse);
    const tol = Math.max(0, question.numericToleranceHundredths ?? 0);
    const isCorrect = Math.abs(respHundredths - question.numericAnswerHundredths) <= tol;
    return {
      requiresManualReview: false,
      isCorrect,
      awardedMarksHundredths: isCorrect ? maxMarks : penalty > 0 ? -penalty : 0,
    };
  }

  if (question.questionType === "FILL_IN_BLANK") {
    const clean = (input.textResponse ?? "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!clean) {
      return { requiresManualReview: false, isCorrect: null, awardedMarksHundredths: 0 };
    }
    const accepted = new Set(question.acceptedTextAnswers.map((a) => a.trim().toLowerCase().replace(/\s+/g, " ")));
    const isCorrect = accepted.has(clean);
    return {
      requiresManualReview: false,
      isCorrect,
      awardedMarksHundredths: isCorrect ? maxMarks : penalty > 0 ? -penalty : 0,
    };
  }

  return { requiresManualReview: true, isCorrect: null, awardedMarksHundredths: 0 };
}
