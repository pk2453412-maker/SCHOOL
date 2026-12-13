import { createHash } from "node:crypto";
import type { QuizQuestionOptionView, StudentSafeQuizQuestion } from "../types/index";

/**
 * Deterministic Fisher-Yates shuffle seeded via SHA-256 of attempt/question IDs.
 * Ensures question and option randomization stays locked across page reloads for an active attempt.
 */
export function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const hash = createHash("sha256").update(`${seed}:${i}`).digest();
    const rand = hash.readUInt32BE(0);
    const j = rand % (i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function stripQuizAnswerKeys(
  questions: ReadonlyArray<{
    attemptQuestionId: string;
    questionVersionId: string;
    questionType: StudentSafeQuizQuestion["questionType"];
    promptText: string;
    imageUrl?: string | null;
    imageAltText?: string | null;
    marksHundredths: number;
    displayOrder: number;
    options: ReadonlyArray<{ id: string; optionText: string; imageUrl?: string | null; isCorrect?: boolean }>;
    correctOptionIds?: unknown;
    acceptedTextAnswers?: unknown;
    numericAnswerHundredths?: unknown;
    explanation?: unknown;
  }>,
): StudentSafeQuizQuestion[] {
  return questions.map((q) => ({
    attemptQuestionId: q.attemptQuestionId,
    questionVersionId: q.questionVersionId,
    questionType: q.questionType,
    promptText: q.promptText,
    imageUrl: q.imageUrl ?? null,
    imageAltText: q.imageAltText ?? null,
    marksHundredths: q.marksHundredths,
    displayOrder: q.displayOrder,
    options: q.options.map((opt): QuizQuestionOptionView => ({
      id: opt.id,
      optionText: opt.optionText,
      imageUrl: opt.imageUrl ?? null,
    })),
  }));
}

export function canRevealQuizAnswers(input: {
  quizType: "PRACTICE" | "GRADED" | "REVISION" | "CHAPTER_TEST" | "DIAGNOSTIC";
  feedbackReleasePolicy: "IMMEDIATE_PRACTICE" | "AFTER_SUBMISSION" | "AFTER_TEACHER_PUBLISH";
  attemptStatus: string;
  isResultPublished: boolean;
}): boolean {
  if (input.attemptStatus === "IN_PROGRESS" || input.attemptStatus === "CANCELLED") {
    return false;
  }
  if (input.feedbackReleasePolicy === "IMMEDIATE_PRACTICE") {
    return input.quizType === "PRACTICE" || input.isResultPublished;
  }
  if (input.feedbackReleasePolicy === "AFTER_SUBMISSION") {
    return (
      input.attemptStatus === "SUBMITTED" ||
      input.attemptStatus === "TIME_EXPIRED" ||
      input.attemptStatus === "GRADED"
    );
  }
  return input.isResultPublished;
}
