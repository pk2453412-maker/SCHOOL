export const lmsContentStatuses = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;
export type LmsContentStatus = (typeof lmsContentStatuses)[number];

export const assignmentTypes = [
  "HOMEWORK",
  "WORKSHEET",
  "PROJECT",
  "PRACTICAL",
  "ESSAY",
  "RESEARCH",
  "CLASSWORK",
  "OTHER",
] as const;
export type AssignmentType = (typeof assignmentTypes)[number];

export const assignmentLifecycleStatuses = [
  "DRAFT",
  "SCHEDULED",
  "PUBLISHED",
  "CLOSED",
  "ARCHIVED",
  "CANCELLED",
] as const;
export type AssignmentLifecycleStatus = (typeof assignmentLifecycleStatuses)[number];

export const submissionModes = [
  "NONE",
  "TEXT",
  "PHOTO",
  "PDF",
  "DOCUMENT",
  "MULTI_ATTACHMENT",
  "OFFLINE_APPROVED",
] as const;
export type SubmissionMode = (typeof submissionModes)[number];

export const submissionLifecycleStatuses = [
  "NOT_STARTED",
  "DRAFT",
  "SUBMITTED",
  "SUBMITTED_LATE",
  "UNDER_REVIEW",
  "RETURNED",
  "RESUBMITTED",
  "GRADED",
  "EXCUSED",
] as const;
export type SubmissionLifecycleStatus = (typeof submissionLifecycleStatuses)[number];

export const lessonPlanStatuses = [
  "DRAFT",
  "SUBMITTED",
  "CHANGES_REQUESTED",
  "APPROVED",
  "COMPLETED",
  "RESCHEDULED",
] as const;
export type LessonPlanStatus = (typeof lessonPlanStatuses)[number];

export const syllabusProgressStatuses = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REVIEW_REQUIRED",
] as const;
export type SyllabusProgressStatus = (typeof syllabusProgressStatuses)[number];

export const questionTypes = [
  "SINGLE_CHOICE_MCQ",
  "MULTIPLE_CHOICE_MCQ",
  "TRUE_FALSE",
  "FILL_IN_BLANK",
  "SHORT_ANSWER",
  "LONG_ANSWER",
  "NUMERIC",
  "MATCHING",
] as const;
export type QuestionType = (typeof questionTypes)[number];

export const questionVisibilities = ["AUTHOR_ONLY", "DEPARTMENT", "SCHOOL_WIDE"] as const;
export type QuestionVisibility = (typeof questionVisibilities)[number];

export const quizTypes = [
  "PRACTICE",
  "GRADED",
  "REVISION",
  "CHAPTER_TEST",
  "DIAGNOSTIC",
] as const;
export type QuizType = (typeof quizTypes)[number];

export const quizAttemptStatuses = [
  "IN_PROGRESS",
  "SUBMITTED",
  "TIME_EXPIRED",
  "GRADED",
  "CANCELLED",
] as const;
export type QuizAttemptStatus = (typeof quizAttemptStatuses)[number];

export const discussionModerationActions = [
  "REPORTED",
  "HIDDEN",
  "RESTORED",
  "LOCKED",
  "UNLOCKED",
] as const;
export type DiscussionModerationAction = (typeof discussionModerationActions)[number];

export type LessonBlockType =
  | "HEADING"
  | "PARAGRAPH"
  | "RICH_TEXT"
  | "IMAGE"
  | "PDF"
  | "VIDEO"
  | "AUDIO"
  | "TABLE"
  | "FORMULA"
  | "CODE"
  | "OBJECTIVE"
  | "NOTE"
  | "PRACTICE_QUESTION"
  | "WORKSHEET"
  | "EXTERNAL_LINK";

export interface LessonBlock {
  id: string;
  type: LessonBlockType;
  order: number;
  title?: string;
  content?: string;
  url?: string;
  fileAssetId?: string;
  caption?: string;
  language?: string;
  rows?: string[][];
}

export interface QuizQuestionOptionView {
  id: string;
  optionText: string;
  imageUrl?: string | null;
}

export interface StudentSafeQuizQuestion {
  attemptQuestionId: string;
  questionVersionId: string;
  questionType: QuestionType;
  promptText: string;
  imageUrl?: string | null;
  imageAltText?: string | null;
  marksHundredths: number;
  displayOrder: number;
  options: QuizQuestionOptionView[];
}

export interface ServerQuestionWithKey {
  questionVersionId: string;
  questionType: QuestionType;
  promptText: string;
  marksHundredths: number;
  negativeMarksHundredths: number;
  numericToleranceHundredths: number | null;
  correctOptionIds: string[];
  acceptedTextAnswers: string[];
  numericAnswerHundredths: number | null;
  matchingPairs: Record<string, string> | null;
  explanation?: string | null;
}

export interface LmsTenantScopeContext {
  schoolId: string;
  branchId?: string | null;
  academicSessionId: string;
  actorUserId: string;
}
