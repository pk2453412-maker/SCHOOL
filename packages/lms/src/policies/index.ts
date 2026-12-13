import type {
  AssignmentLifecycleStatus,
  LessonPlanStatus,
  LmsContentStatus,
  QuizAttemptStatus,
  SubmissionLifecycleStatus,
} from "../types/index";

const CONTENT_TRANSITIONS: Record<LmsContentStatus, readonly LmsContentStatus[]> = {
  DRAFT: ["PENDING_REVIEW", "PUBLISHED", "ARCHIVED"],
  PENDING_REVIEW: ["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"],
  PUBLISHED: ["UNPUBLISHED", "ARCHIVED"],
  UNPUBLISHED: ["DRAFT", "PENDING_REVIEW", "PUBLISHED", "ARCHIVED"],
  ARCHIVED: [],
};

const ASSIGNMENT_TRANSITIONS: Record<AssignmentLifecycleStatus, readonly AssignmentLifecycleStatus[]> = {
  DRAFT: ["SCHEDULED", "PUBLISHED", "CANCELLED", "ARCHIVED"],
  SCHEDULED: ["PUBLISHED", "DRAFT", "CANCELLED"],
  PUBLISHED: ["CLOSED", "CANCELLED", "ARCHIVED"],
  CLOSED: ["PUBLISHED", "ARCHIVED"],
  CANCELLED: ["ARCHIVED"],
  ARCHIVED: [],
};

const SUBMISSION_TRANSITIONS: Record<SubmissionLifecycleStatus, readonly SubmissionLifecycleStatus[]> = {
  NOT_STARTED: ["DRAFT", "SUBMITTED", "SUBMITTED_LATE", "EXCUSED"],
  DRAFT: ["SUBMITTED", "SUBMITTED_LATE", "EXCUSED"],
  SUBMITTED: ["UNDER_REVIEW", "RETURNED", "GRADED", "EXCUSED"],
  SUBMITTED_LATE: ["UNDER_REVIEW", "RETURNED", "GRADED", "EXCUSED"],
  UNDER_REVIEW: ["RETURNED", "GRADED", "EXCUSED"],
  RETURNED: ["RESUBMITTED", "GRADED", "EXCUSED"],
  RESUBMITTED: ["UNDER_REVIEW", "RETURNED", "GRADED"],
  GRADED: ["RETURNED", "GRADED"],
  EXCUSED: ["SUBMITTED", "GRADED"],
};

const LESSON_PLAN_TRANSITIONS: Record<LessonPlanStatus, readonly LessonPlanStatus[]> = {
  DRAFT: ["SUBMITTED", "APPROVED", "COMPLETED", "RESCHEDULED"],
  SUBMITTED: ["CHANGES_REQUESTED", "APPROVED"],
  CHANGES_REQUESTED: ["DRAFT", "SUBMITTED", "APPROVED"],
  APPROVED: ["COMPLETED", "RESCHEDULED"],
  COMPLETED: ["RESCHEDULED"],
  RESCHEDULED: ["DRAFT", "SUBMITTED", "APPROVED", "COMPLETED"],
};

const QUIZ_ATTEMPT_TRANSITIONS: Record<QuizAttemptStatus, readonly QuizAttemptStatus[]> = {
  IN_PROGRESS: ["SUBMITTED", "TIME_EXPIRED", "CANCELLED"],
  SUBMITTED: ["SUBMITTED", "GRADED"],
  TIME_EXPIRED: ["GRADED"],
  GRADED: ["GRADED"],
  CANCELLED: [],
};

export function canTransitionContentStatus(from: LmsContentStatus, to: LmsContentStatus): boolean {
  return CONTENT_TRANSITIONS[from].includes(to);
}

export function canTransitionAssignmentStatus(
  from: AssignmentLifecycleStatus,
  to: AssignmentLifecycleStatus,
): boolean {
  return ASSIGNMENT_TRANSITIONS[from].includes(to);
}

export function canTransitionSubmissionStatus(
  from: SubmissionLifecycleStatus,
  to: SubmissionLifecycleStatus,
): boolean {
  return SUBMISSION_TRANSITIONS[from].includes(to);
}

export function canTransitionLessonPlanStatus(from: LessonPlanStatus, to: LessonPlanStatus): boolean {
  return LESSON_PLAN_TRANSITIONS[from].includes(to);
}

export function canTransitionQuizAttemptStatus(
  from: QuizAttemptStatus,
  to: QuizAttemptStatus,
): boolean {
  return QUIZ_ATTEMPT_TRANSITIONS[from].includes(to);
}

export interface LmsStoragePolicyConfig {
  maxVideoUploadBytes: number;
  maxAttachmentUploadBytes: number;
  maxDailySchoolUploadBytes: number;
  maxLessonAttachments: number;
  maxConcurrentMediaJobs: number;
  transcodingEnabled: boolean;
}

export const defaultLmsStoragePolicy: LmsStoragePolicyConfig = {
  maxVideoUploadBytes: 250 * 1024 * 1024, // 250 MiB safe VPS baseline
  maxAttachmentUploadBytes: 25 * 1024 * 1024,
  maxDailySchoolUploadBytes: 2 * 1024 * 1024 * 1024,
  maxLessonAttachments: 15,
  maxConcurrentMediaJobs: 1,
  transcodingEnabled: false,
};

export function evaluateLmsMediaUploadPolicy(input: {
  sizeBytes: number;
  category: "VIDEO" | "AUDIO" | "OTHER";
  usedSchoolBytes: number;
  schoolQuotaBytes: number;
  dailyUploadedBytes: number;
  policy?: Partial<LmsStoragePolicyConfig>;
}): { allowed: boolean; reason?: string } {
  const cfg = { ...defaultLmsStoragePolicy, ...input.policy };
  if (input.sizeBytes <= 0) {
    return { allowed: false, reason: "File cannot be empty." };
  }
  const perFileMax = input.category === "VIDEO" ? cfg.maxVideoUploadBytes : cfg.maxAttachmentUploadBytes;
  if (input.sizeBytes > perFileMax) {
    return { allowed: false, reason: `Upload exceeds configured ${Math.round(perFileMax / (1024 * 1024))} MiB file size limit.` };
  }
  if (input.dailyUploadedBytes + input.sizeBytes > cfg.maxDailySchoolUploadBytes) {
    return { allowed: false, reason: "School daily upload volume limit exceeded." };
  }
  if (input.schoolQuotaBytes > 0 && input.usedSchoolBytes + input.sizeBytes > input.schoolQuotaBytes) {
    return { allowed: false, reason: "School storage quota exceeded." };
  }
  return { allowed: true };
}
