import { z } from "zod";

export const uuidSchema = z.string().uuid();
export const dateIsoSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format");

export const createTermSchema = z
  .object({
    academicSessionId: uuidSchema,
    code: z.string().trim().min(2).max(32),
    name: z.string().trim().min(2).max(120),
    startDate: dateIsoSchema,
    endDate: dateIsoSchema,
    displayOrder: z.number().int().min(1).max(20).default(1),
    applicableGradeIds: z.array(uuidSchema).default([]),
    resultWeightBps: z.number().int().min(0).max(10_000).default(10_000),
  })
  .strict();

export const createExamTypeSchema = z
  .object({
    code: z.string().trim().min(2).max(32),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).optional(),
    defaultPattern: z
      .enum(["MARKS_BASED", "GRADE_BASED", "COMPETENCY_BASED", "DESCRIPTIVE", "WEIGHTED_TERM", "THEORY_PRACTICAL"])
      .default("MARKS_BASED"),
    contributesToAnnual: z.boolean().default(true),
    defaultWeightBps: z.number().int().min(0).max(10_000).default(10_000),
    applicableGradeIds: z.array(uuidSchema).default([]),
  })
  .strict();

export const createExaminationSchema = z
  .object({
    branchId: uuidSchema,
    academicSessionId: uuidSchema,
    termId: uuidSchema.optional().nullable(),
    examTypeId: uuidSchema,
    gradingScaleId: uuidSchema.optional().nullable(),
    code: z.string().trim().min(2).max(48),
    name: z.string().trim().min(3).max(160),
    pattern: z
      .enum(["MARKS_BASED", "GRADE_BASED", "COMPETENCY_BASED", "DESCRIPTIVE", "WEIGHTED_TERM", "THEORY_PRACTICAL"])
      .default("MARKS_BASED"),
    startDate: dateIsoSchema,
    endDate: dateIsoSchema,
    resultWeightBps: z.number().int().min(0).max(10_000).default(10_000),
    contributesToResult: z.boolean().default(true),
    rankingEnabled: z.boolean().default(false),
    instructions: z.string().trim().max(2000).optional(),
    classes: z
      .array(
        z.object({
          academicClassId: uuidSchema,
          classSectionId: uuidSchema.optional().nullable(),
          gradeLevelId: uuidSchema.optional().nullable(),
          streamId: uuidSchema.optional().nullable(),
        }),
      )
      .min(1),
    subjects: z
      .array(
        z.object({
          academicClassId: uuidSchema,
          subjectId: uuidSchema,
          teachingGroupId: uuidSchema.optional().nullable(),
          maxMarks: z.number().positive().max(2000),
          passingMarks: z.number().min(0).max(2000),
          isCompulsory: z.boolean().default(true),
          requiresComponentPass: z.boolean().default(false),
          weightBps: z.number().int().min(0).max(10_000).default(10_000),
          components: z
            .array(
              z.object({
                code: z.string().trim().min(1).max(32),
                name: z.string().trim().min(1).max(120),
                kind: z
                  .enum([
                    "WRITTEN",
                    "ORAL",
                    "PRACTICAL",
                    "PROJECT",
                    "ASSIGNMENT",
                    "VIVA",
                    "CLASSWORK",
                    "INTERNAL_ASSESSMENT",
                    "COMPETENCY",
                    "CO_CURRICULAR",
                  ])
                  .default("WRITTEN"),
                maxMarks: z.number().positive().max(2000),
                passingMarks: z.number().min(0).max(2000).optional().nullable(),
                allowNegative: z.boolean().default(false),
                weightBps: z.number().int().min(0).max(10_000).default(10_000),
              }),
            )
            .min(1),
        }),
      )
      .min(1),
  })
  .strict();

export const examScheduleEntrySchema = z
  .object({
    examinationSubjectId: uuidSchema,
    academicClassId: uuidSchema,
    classSectionId: uuidSchema.optional().nullable(),
    subjectId: uuidSchema,
    examinationRoomId: uuidSchema.optional().nullable(),
    examDate: dateIsoSchema,
    startMinute: z.number().int().min(300).max(1380),
    endMinute: z.number().int().min(315).max(1439),
    sessionSlot: z.string().trim().min(1).max(24).default("MORNING"),
    instructions: z.string().trim().max(500).optional(),
  })
  .strict();

export const marksEntryItemSchema = z
  .object({
    studentId: uuidSchema,
    obtainedMarks: z.number().finite().min(-1000).max(2000).nullable(),
    attendanceStatus: z.enum(["NOT_MARKED", "PRESENT", "ABSENT", "EXEMPTED", "DEFERRED"]).default("PRESENT"),
    remarks: z.string().trim().max(300).optional().nullable(),
  })
  .strict();

export const bulkMarksSaveSchema = z
  .object({
    componentId: uuidSchema,
    academicClassId: uuidSchema,
    classSectionId: uuidSchema.optional().nullable(),
    teachingGroupId: uuidSchema.optional().nullable(),
    submitForReview: z.boolean().default(false),
    entries: z.array(marksEntryItemSchema).min(1).max(500),
  })
  .strict();

export const gradingScaleSchema = z
  .object({
    code: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).optional(),
    scaleKind: z.enum(["PERCENTAGE", "GPA", "COMPETENCY"]).default("PERCENTAGE"),
    isDefault: z.boolean().default(false),
    bands: z
      .array(
        z.object({
          gradeLabel: z.string().trim().min(1).max(24),
          minScore: z.number().min(0).max(100),
          maxScore: z.number().min(0).max(100),
          maxExclusive: z.boolean().default(true),
          gradePoint: z.number().min(0).max(10).nullable().default(null),
          description: z.string().trim().max(200).optional().nullable(),
          isPassing: z.boolean().default(true),
          displayOrder: z.number().int().min(1).max(50),
        }),
      )
      .min(2),
  })
  .strict();

export const marksCorrectionRequestSchema = z
  .object({
    marksEntryId: uuidSchema,
    proposedMarks: z.number().min(0).max(2000).nullable(),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();
