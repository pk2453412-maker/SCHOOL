import { z } from "zod";
import {
  assignmentLifecycleStatuses,
  assignmentTypes,
  discussionModerationActions,
  lessonPlanStatuses,
  lmsContentStatuses,
  questionTypes,
  questionVisibilities,
  quizTypes,
  submissionModes,
  syllabusProgressStatuses,
} from "../types/index";

export const uuidSchema = z.string().uuid();
export const nonEmptyTextSchema = z.string().trim().min(1).max(300);

export const lessonBlockSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    type: z.enum([
      "HEADING",
      "PARAGRAPH",
      "RICH_TEXT",
      "IMAGE",
      "PDF",
      "VIDEO",
      "AUDIO",
      "TABLE",
      "FORMULA",
      "CODE",
      "OBJECTIVE",
      "NOTE",
      "PRACTICE_QUESTION",
      "WORKSHEET",
      "EXTERNAL_LINK",
    ]),
    order: z.number().int().min(0).max(500),
    title: z.string().trim().max(300).optional(),
    content: z.string().max(50000).optional(),
    url: z.string().trim().max(1000).optional(),
    fileAssetId: z.string().uuid().optional(),
    caption: z.string().trim().max(500).optional(),
    language: z.string().trim().max(40).optional(),
    rows: z.array(z.array(z.string().max(1000)).max(20)).max(100).optional(),
  })
  .strict();

export const createClassroomSchema = z
  .object({
    branchId: z.string().uuid().nullable().optional(),
    academicSessionId: z.string().uuid(),
    academicClassId: z.string().uuid().nullable().optional(),
    classSectionId: z.string().uuid().nullable().optional(),
    teachingGroupId: z.string().uuid().nullable().optional(),
    subjectId: z.string().uuid(),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1000).optional(),
  })
  .strict();

export const createCourseSchema = z
  .object({
    digitalClassroomId: z.string().uuid().nullable().optional(),
    academicSessionId: z.string().uuid(),
    subjectId: z.string().uuid(),
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(3000).optional(),
    objectives: z.array(z.string().trim().min(1).max(400)).max(30).default([]),
    status: z.enum(lmsContentStatuses).default("DRAFT"),
  })
  .strict();

export const createSyllabusSchema = z
  .object({
    academicSessionId: z.string().uuid(),
    subjectId: z.string().uuid(),
    academicClassId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(2).max(200),
    chapters: z
      .array(
        z
          .object({
            title: z.string().trim().min(1).max(200),
            orderIndex: z.number().int().min(1).max(200),
            estimatedMinutes: z.number().int().min(5).max(10000).default(120),
            weightPoints: z.number().int().min(1).max(100).default(10),
            topics: z
              .array(
                z
                  .object({
                    title: z.string().trim().min(1).max(200),
                    orderIndex: z.number().int().min(1).max(200),
                    learningObjectives: z.array(z.string().trim().min(1).max(300)).max(15).default([]),
                  })
                  .strict(),
              )
              .max(100)
              .default([]),
          })
          .strict(),
      )
      .min(1)
      .max(100),
  })
  .strict();

export const createLessonSchema = z
  .object({
    courseId: z.string().uuid().nullable().optional(),
    digitalClassroomId: z.string().uuid().nullable().optional(),
    subjectId: z.string().uuid(),
    chapterTitle: z.string().trim().max(200).optional(),
    topicTitle: z.string().trim().max(200).optional(),
    title: z.string().trim().min(2).max(200),
    summary: z.string().trim().max(1000).optional(),
    estimatedMinutes: z.number().int().min(1).max(600).default(30),
    blocks: z.array(lessonBlockSchema).min(1).max(200),
    publishAtIso: z.string().datetime().nullable().optional(),
  })
  .strict();

export const createLearningMaterialSchema = z
  .object({
    digitalClassroomId: z.string().uuid().nullable().optional(),
    courseId: z.string().uuid().nullable().optional(),
    subjectId: z.string().uuid(),
    category: z.enum(["NOTE", "WORKSHEET", "SLIDES", "DOCUMENT", "SPREADSHEET", "IMAGE", "AUDIO", "VIDEO", "EXTERNAL_LINK"]),
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(1500).optional(),
    chapterLabel: z.string().trim().max(150).optional(),
    topicLabel: z.string().trim().max(150).optional(),
    externalUrl: z.string().trim().url().max(1000).nullable().optional(),
    fileAssetId: z.string().uuid().nullable().optional(),
    storageSubcategory: z.enum(["courses", "lessons", "notes", "worksheets", "videos", "audio", "assignments"]).default("notes"),
    mimeType: z.string().trim().max(120).optional(),
    sizeBytes: z.number().int().min(0).max(524_288_000).default(0),
    durationSeconds: z.number().int().min(0).max(86400).nullable().optional(),
  })
  .strict();

export const createLessonPlanSchema = z
  .object({
    digitalClassroomId: z.string().uuid().nullable().optional(),
    subjectId: z.string().uuid(),
    academicSessionId: z.string().uuid(),
    academicClassId: z.string().uuid().nullable().optional(),
    classSectionId: z.string().uuid().nullable().optional(),
    planType: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).default("DAILY"),
    plannedDateIso: z.string().datetime(),
    chapterTitle: z.string().trim().min(1).max(200),
    topicTitle: z.string().trim().min(1).max(200),
    objectives: z.array(z.string().trim().min(1).max(300)).min(1).max(20),
    teachingMethod: z.string().trim().min(2).max(1000),
    activities: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
    assessmentStrategy: z.string().trim().max(1000).optional(),
    requiresApproval: z.boolean().default(false),
    status: z.enum(lessonPlanStatuses).default("DRAFT"),
  })
  .strict();

export const updateSyllabusProgressSchema = z
  .object({
    syllabusChapterId: z.string().uuid(),
    status: z.enum(syllabusProgressStatuses),
    completedTopicsCount: z.number().int().min(0).max(200),
    totalTopicsCount: z.number().int().min(1).max(200),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const rubricInputSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1000).optional(),
    totalMaxMarks: z.number().positive().max(1000),
    criteria: z
      .array(
        z
          .object({
            title: z.string().trim().min(1).max(160),
            description: z.string().trim().max(500).optional(),
            maxMarks: z.number().positive().max(1000),
            levels: z.array(z.object({ label: z.string().trim().min(1).max(60), points: z.number().min(0) }).strict()).max(10).default([]),
          })
          .strict(),
      )
      .min(1)
      .max(20),
  })
  .strict();

export const createAssignmentSchema = z
  .object({
    digitalClassroomId: z.string().uuid(),
    subjectId: z.string().uuid(),
    academicSessionId: z.string().uuid(),
    assignmentType: z.enum(assignmentTypes),
    title: z.string().trim().min(2).max(200),
    instructions: z.string().trim().min(2).max(20000),
    submissionMode: z.enum(submissionModes),
    maxMarks: z.number().min(0).max(1000).default(0),
    rubricId: z.string().uuid().nullable().optional(),
    assignedAtIso: z.string().datetime(),
    availableFromIso: z.string().datetime().nullable().optional(),
    dueAtIso: z.string().datetime(),
    allowLateSubmission: z.boolean().default(false),
    gracePeriodMinutes: z.number().int().min(0).max(10080).default(0),
    allowResubmission: z.boolean().default(false),
    isGroupSubmission: z.boolean().default(false),
    publishFeedbackImmediately: z.boolean().default(false),
    status: z.enum(assignmentLifecycleStatuses).default("DRAFT"),
    audienceStudentIds: z.array(z.string().uuid()).max(500).default([]),
    attachmentAssetIds: z.array(z.string().uuid()).max(15).default([]),
    copyFromAssignmentId: z.string().uuid().nullable().optional(),
  })
  .strict();

export const updateAssignmentSchema = z
  .object({
    subjectId: z.string().uuid().optional(),
    assignmentType: z.enum(assignmentTypes).optional(),
    title: z.string().trim().min(2).max(200).optional(),
    instructions: z.string().trim().min(2).max(20000).optional(),
    submissionMode: z.enum(submissionModes).optional(),
    maxMarks: z.number().min(0).max(1000).optional(),
    rubricId: z.string().uuid().nullable().optional(),
    availableFromIso: z.string().datetime().nullable().optional(),
    dueAtIso: z.string().datetime().optional(),
    allowLateSubmission: z.boolean().optional(),
    gracePeriodMinutes: z.number().int().min(0).max(10080).optional(),
    allowResubmission: z.boolean().optional(),
    publishFeedbackImmediately: z.boolean().optional(),
    status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
    audienceStudentIds: z.array(z.string().uuid()).max(500).optional(),
    attachmentAssetIds: z.array(z.string().uuid()).max(15).optional(),
  })
  .strict();

export const updateLearningMaterialSchema = z
  .object({
    status: z.enum(["PUBLISHED", "UNPUBLISHED", "ARCHIVED"]).optional(),
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(1500).nullable().optional(),
    externalUrl: z.string().trim().url().max(1000).nullable().optional(),
    fileAssetId: z.string().uuid().nullable().optional(),
  })
  .strict();

export const createQuestionBankSchema = z
  .object({
    academicClassId: z.string().uuid(),
    subjectId: z.string().uuid(),
    title: z.string().trim().min(2).max(180),
    visibility: z.enum(questionVisibilities).default("DEPARTMENT"),
  })
  .strict();

export const quizAttemptGradeSchema = z
  .object({
    attemptId: z.string().uuid(),
    grades: z
      .array(
        z
          .object({
            attemptQuestionId: z.string().uuid(),
            awardedMarks: z.number().min(0).max(1000),
            teacherComment: z.string().trim().max(500).optional(),
          })
          .strict(),
      )
      .max(200)
      .default([]),
    publishResults: z.boolean().default(false),
  })
  .strict();

export const submitAssignmentSchema = z
  .object({
    submissionIdempotencyKey: z.string().trim().min(6).max(128),
    action: z.enum(["SAVE_DRAFT", "SUBMIT", "RESUBMIT"]),
    responseText: z.string().max(30000).optional(),
    externalRefUrl: z.string().trim().url().max(1000).nullable().optional(),
    attachmentAssetIds: z.array(z.string().uuid()).max(10).default([]),
  })
  .strict();

export const gradeSubmissionSchema = z
  .object({
    action: z.enum(["MARK_REVIEWED", "RETURN_FOR_CORRECTION", "GRADE_DRAFT", "PUBLISH_FEEDBACK"]),
    obtainedMarks: z.number().min(0).max(1000).nullable().optional(),
    letterGrade: z.string().trim().max(12).nullable().optional(),
    feedbackText: z.string().trim().max(5000).optional(),
    criterionScores: z
      .array(
        z
          .object({
            criterionId: z.string().uuid(),
            marks: z.number().min(0).max(1000),
            comment: z.string().trim().max(500).optional(),
          })
          .strict(),
      )
      .max(20)
      .default([]),
  })
  .strict();

export const createQuestionSchema = z
  .object({
    questionBankId: z.string().uuid(),
    subjectId: z.string().uuid(),
    questionType: z.enum(questionTypes),
    visibility: z.enum(questionVisibilities).default("AUTHOR_ONLY"),
    difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
    chapterLabel: z.string().trim().max(150).optional(),
    topicLabel: z.string().trim().max(150).optional(),
    promptText: z.string().trim().min(2).max(5000),
    imageAltText: z.string().trim().max(300).optional(),
    maxMarks: z.number().positive().max(200),
    negativeMarks: z.number().min(0).max(200).default(0),
    numericTolerance: z.number().min(0).max(1000).nullable().optional(),
    options: z
      .array(
        z
          .object({
            key: z.string().trim().min(1).max(32),
            text: z.string().trim().min(1).max(1000),
            isCorrect: z.boolean().default(false),
          })
          .strict(),
      )
      .max(12)
      .default([]),
    acceptedTextAnswers: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
    numericCorrectAnswer: z.number().nullable().optional(),
    matchingPairs: z.record(z.string(), z.string()).nullable().optional(),
    explanation: z.string().trim().max(3000).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  })
  .strict();

export const createQuizSchema = z
  .object({
    digitalClassroomId: z.string().uuid(),
    subjectId: z.string().uuid(),
    academicSessionId: z.string().uuid(),
    quizType: z.enum(quizTypes),
    title: z.string().trim().min(2).max(200),
    instructions: z.string().trim().max(10000).optional(),
    availableFromIso: z.string().datetime(),
    availableUntilIso: z.string().datetime(),
    durationMinutes: z.number().int().min(1).max(360),
    maxAttempts: z.number().int().min(1).max(20).default(1),
    passPercentage: z.number().min(0).max(100).default(40),
    shuffleQuestions: z.boolean().default(false),
    shuffleOptions: z.boolean().default(false),
    allowPartialCredit: z.boolean().default(false),
    enableNegativeMarking: z.boolean().default(false),
    feedbackReleasePolicy: z.enum(["IMMEDIATE_PRACTICE", "AFTER_SUBMISSION", "AFTER_TEACHER_PUBLISH"]).default("AFTER_TEACHER_PUBLISH"),
    questionVersionIds: z.array(z.string().uuid()).min(1).max(200),
  })
  .strict();

export const quizAutosaveSchema = z
  .object({
    attemptQuestionId: z.string().uuid(),
    selectedOptionIds: z.array(z.string().trim().min(1).max(64)).max(12).default([]),
    textResponse: z.string().max(10000).nullable().optional(),
    numericResponse: z.number().nullable().optional(),
    matchingResponse: z.record(z.string(), z.string()).nullable().optional(),
    clientSavedSeq: z.number().int().min(0).default(0),
  })
  .strict();

export const discussionPostSchema = z
  .object({
    digitalClassroomId: z.string().uuid(),
    lessonId: z.string().uuid().nullable().optional(),
    chapterLabel: z.string().trim().max(150).optional(),
    title: z.string().trim().min(2).max(200),
    messageBody: z.string().trim().min(1).max(5000),
    isAnnouncement: z.boolean().default(false),
  })
  .strict();

export const discussionModerationSchema = z
  .object({
    action: z.enum(discussionModerationActions),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export const internalAssessmentLinkSchema = z
  .object({
    assignmentId: z.string().uuid().nullable().optional(),
    quizId: z.string().uuid().nullable().optional(),
    assessmentComponentId: z.string().uuid(),
    conversionScaleMaxMarks: z.number().positive().max(1000),
    idempotencyKey: z.string().trim().min(6).max(128),
  })
  .strict();
