import { z } from "zod";
import { parseTimeToMinutes } from "../types/index";

const uuidSchema = z.string().uuid();
const codeSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/);
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/);

export const subjectCategorySchema = z.enum([
  "CORE",
  "ELECTIVE",
  "OPTIONAL",
  "PRACTICAL",
  "LANGUAGE",
  "CO_CURRICULAR",
  "ACTIVITY",
]);

export const classroomTypeSchema = z.enum([
  "STANDARD_CLASSROOM",
  "SCIENCE_LAB",
  "COMPUTER_LAB",
  "LIBRARY",
  "MUSIC_ROOM",
  "ART_ROOM",
  "AUDITORIUM",
  "SPORTS_FACILITY",
  "EXAMINATION_HALL",
  "OTHER",
]);

export const periodSlotTypeSchema = z.enum([
  "TEACHING",
  "ASSEMBLY",
  "SHORT_BREAK",
  "LUNCH",
  "ACTIVITY",
  "LIBRARY",
  "SPORTS",
  "OTHER",
]);

export const createGradeLevelSchema = z.object({
  code: codeSchema.max(32),
  name: z.string().trim().min(1).max(100),
  stage: z
    .enum(["PRE_PRIMARY", "PRIMARY", "MIDDLE", "SECONDARY", "SENIOR_SECONDARY", "CUSTOM"])
    .default("CUSTOM"),
  displayOrder: z.number().int().min(0).max(500).default(0),
  defaultCapacity: z.number().int().min(1).max(500).default(40),
  nextGradeLevelId: uuidSchema.nullish(),
}).strict();

export const createStreamSchema = z.object({
  code: codeSchema.max(32),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(400).optional(),
  eligibleGradeCodes: z.array(z.string().trim().min(1).max(32)).max(25).default([]),
}).strict();

export const createAcademicClassSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  gradeLevelId: uuidSchema,
  streamId: uuidSchema.nullish(),
  shiftId: uuidSchema.nullish(),
  code: codeSchema,
  name: z.string().trim().min(1).max(120),
  displayOrder: z.number().int().min(0).max(500).default(0),
  maxCapacity: z.number().int().min(1).max(1000).default(120),
  notes: z.string().trim().max(400).optional(),
}).strict();

export const createClassSectionSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  academicClassId: uuidSchema,
  code: codeSchema.max(32),
  name: z.string().trim().min(1).max(80),
  maxCapacity: z.number().int().min(1).max(300).default(40),
  homeroomClassroomId: uuidSchema.nullish(),
  shiftId: uuidSchema.nullish(),
}).strict();

export const createSubjectSchema = z.object({
  code: codeSchema.max(32),
  name: z.string().trim().min(1).max(120),
  shortName: z.string().trim().min(1).max(24),
  description: z.string().trim().max(400).optional(),
  category: subjectCategorySchema.default("CORE"),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#4F46E5"),
  hasTheory: z.boolean().default(true),
  hasPractical: z.boolean().default(false),
  requiredRoomType: classroomTypeSchema.nullish(),
}).strict();

export const createSubjectGroupSchema = z.object({
  code: codeSchema.max(32),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(400).optional(),
  category: subjectCategorySchema.default("ELECTIVE"),
  minSelections: z.number().int().min(0).max(10).default(1),
  maxSelections: z.number().int().min(1).max(10).default(1),
  eligibleGradeIds: z.array(uuidSchema).max(30).default([]),
  eligibleStreamIds: z.array(uuidSchema).max(20).default([]),
  subjectIds: z.array(uuidSchema).min(1).max(40),
  incompatiblePairs: z.array(z.tuple([uuidSchema, uuidSchema])).max(50).default([]),
}).strict().refine((data) => data.maxSelections >= data.minSelections, {
  message: "maxSelections must be greater than or equal to minSelections",
});

export const upsertCurriculumSchema = z.object({
  branchId: uuidSchema.nullish(),
  academicSessionId: uuidSchema,
  gradeLevelId: uuidSchema,
  academicClassId: uuidSchema.nullish(),
  streamId: uuidSchema.nullish(),
  title: z.string().trim().min(2).max(160),
  subjects: z
    .array(
      z.object({
        subjectId: uuidSchema,
        subjectGroupId: uuidSchema.nullish(),
        isCompulsory: z.boolean().default(true),
        theoryPeriodsPerWeek: z.number().int().min(0).max(30),
        practicalPeriodsPerWeek: z.number().int().min(0).max(20).default(0),
        consecutivePracticalPeriods: z.number().int().min(1).max(4).default(1),
        maxPerDay: z.number().int().min(1).max(6).default(2),
        requiredRoomType: classroomTypeSchema.nullish(),
        allowSplitSections: z.boolean().default(false),
        schedulingPriority: z.number().int().min(1).max(100).default(50),
      }).strict(),
    )
    .min(1)
    .max(60),
}).strict();

export const createClassroomSchema = z.object({
  branchId: uuidSchema,
  code: codeSchema.max(32),
  name: z.string().trim().min(1).max(120),
  building: z.string().trim().max(100).optional(),
  floor: z.string().trim().max(40).optional(),
  capacity: z.number().int().min(1).max(2000).default(40),
  roomType: classroomTypeSchema.default("STANDARD_CLASSROOM"),
  facilities: z.array(z.string().trim().min(1).max(64)).max(30).default([]),
  isShared: z.boolean().default(true),
}).strict();

export const createSchoolShiftSchema = z.object({
  branchId: uuidSchema,
  code: codeSchema.max(32),
  name: z.string().trim().min(1).max(100),
  startTime: timeSchema,
  endTime: timeSchema,
  applicableGradeIds: z.array(uuidSchema).max(40).default([]),
  effectiveFrom: isoDateSchema.optional(),
  effectiveTo: isoDateSchema.nullish(),
}).strict().refine((data) => parseTimeToMinutes(data.endTime) > parseTimeToMinutes(data.startTime), {
  message: "Shift endTime must be after startTime",
});

export const periodSlotInputSchema = z.object({
  periodOrder: z.number().int().min(1).max(30),
  code: codeSchema.max(32),
  label: z.string().trim().min(1).max(80),
  startTime: timeSchema,
  endTime: timeSchema,
  slotType: periodSlotTypeSchema.default("TEACHING"),
}).strict().refine((slot) => parseTimeToMinutes(slot.endTime) > parseTimeToMinutes(slot.startTime), {
  message: "Period endTime must be strictly after startTime",
});

export const createPeriodTemplateSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  shiftId: uuidSchema,
  name: z.string().trim().min(2).max(120),
  applicableDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).default([1, 2, 3, 4, 5]),
  isDefault: z.boolean().default(false),
  slots: z.array(periodSlotInputSchema).min(1).max(30),
}).strict().superRefine((template, ctx) => {
  const ordered = [...template.slots].sort(
    (a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime),
  );
  for (let i = 1; i < ordered.length; i += 1) {
    const prev = ordered[i - 1]!;
    const curr = ordered[i]!;
    if (parseTimeToMinutes(curr.startTime) < parseTimeToMinutes(prev.endTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Overlapping period intervals between ${prev.label} and ${curr.label}`,
      });
    }
  }
});

export const bulkAllocateSectionsSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  academicClassId: uuidSchema,
  mode: z.enum(["MANUAL", "AUTO_BALANCED_CAPACITY"]).default("MANUAL"),
  previewOnly: z.boolean().default(false),
  assignRollNumbers: z.boolean().default(true),
  allocations: z
    .array(
      z.object({
        studentEnrollmentId: uuidSchema,
        targetSectionId: uuidSchema,
        rollNumber: z.string().trim().max(32).optional(),
      }).strict(),
    )
    .max(500)
    .default([]),
  studentEnrollmentIdsForAuto: z.array(uuidSchema).max(500).default([]),
}).strict();

export const upsertTeacherAssignmentSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  employeeId: uuidSchema,
  academicClassId: uuidSchema,
  sectionId: uuidSchema.nullish(),
  teachingGroupId: uuidSchema.nullish(),
  subjectId: uuidSchema,
  assignmentRole: z
    .enum(["PRIMARY_TEACHER", "CO_TEACHER", "PRACTICAL_TEACHER", "SUBSTITUTE", "ACADEMIC_COORDINATOR"])
    .default("PRIMARY_TEACHER"),
  requiredWeeklyPeriods: z.number().int().min(1).max(40),
  consecutivePeriodsRequired: z.number().int().min(1).max(4).default(1),
  effectiveFrom: isoDateSchema,
  effectiveTo: isoDateSchema.nullish(),
}).strict().refine((data) => Boolean(data.sectionId || data.teachingGroupId), {
  message: "Either sectionId or teachingGroupId is required",
});

export const assignClassTeacherSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  sectionId: uuidSchema,
  employeeId: uuidSchema,
  role: z.enum(["PRIMARY", "ASSISTANT"]).default("PRIMARY"),
  effectiveFrom: isoDateSchema,
  effectiveTo: isoDateSchema.nullish(),
  reason: z.string().trim().min(2).max(300),
}).strict();

export const createTimetableSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  shiftId: uuidSchema.nullish(),
  code: codeSchema,
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(500).optional(),
  effectiveFrom: isoDateSchema,
  effectiveTo: isoDateSchema,
}).strict().refine((d) => d.effectiveFrom <= d.effectiveTo, {
  message: "effectiveFrom must be on or before effectiveTo",
});

export const upsertTimetableEntriesSchema = z.object({
  versionId: uuidSchema,
  expectedLockVersion: z.number().int().min(1).optional(),
  entries: z.array(
    z.object({
      id: uuidSchema.optional(),
      periodTemplateId: uuidSchema,
      periodSlotId: uuidSchema,
      weekday: z.number().int().min(0).max(6),
      academicClassId: uuidSchema,
      sectionId: uuidSchema.nullish(),
      teachingGroupId: uuidSchema.nullish(),
      subjectId: uuidSchema,
      primaryTeacherEmployeeId: uuidSchema,
      coTeacherEmployeeIds: z.array(uuidSchema).max(5).default([]),
      classroomId: uuidSchema.nullish(),
      roomPolicy: z
        .enum(["FIXED_HOMEROOM", "SHARED_CLASSROOM", "SPECIALIZED_LAB", "COMBINED_GROUP"])
        .default("FIXED_HOMEROOM"),
      activityType: z.string().trim().max(32).default("THEORY"),
      effectiveFrom: isoDateSchema,
      effectiveTo: isoDateSchema,
      isLocked: z.boolean().default(false),
      notes: z.string().trim().max(300).optional(),
    }).strict(),
  ).max(500),
}).strict();

export const generateTimetableSchema = z.object({
  timetableId: uuidSchema,
  sourceVersionId: uuidSchema.nullish(),
  seed: z.number().int().min(1).max(2147483647).default(42),
  maxDurationMs: z.number().int().min(250).max(30000).default(8000),
  maxIterations: z.number().int().min(100).max(250000).default(50000),
  runInline: z.boolean().default(true),
  avoidSameSubjectBackToBack: z.boolean().default(true),
  preferEvenDailySpread: z.boolean().default(true),
  respectPreferredTeacherWindows: z.boolean().default(true),
  respectPreferredSubjectPeriods: z.boolean().default(true),
}).strict();

export const createTimetableOverrideSchema = z.object({
  timetableId: uuidSchema,
  versionId: uuidSchema,
  baseEntryId: uuidSchema,
  overrideDate: isoDateSchema,
  overrideType: z.enum(["CANCELLED", "RESCHEDULED", "ROOM_CHANGED", "SUBSTITUTE_TEACHER", "EXTRA_CLASS"]),
  newStartTime: timeSchema.nullish(),
  newEndTime: timeSchema.nullish(),
  newClassroomId: uuidSchema.nullish(),
  substituteTeacherEmployeeId: uuidSchema.nullish(),
  reason: z.string().trim().min(3).max(300),
}).strict();

export const copyAcademicSessionConfigSchema = z.object({
  sourceSessionId: uuidSchema,
  targetSessionId: uuidSchema,
  branchId: uuidSchema.nullish(),
  copyClassesAndSections: z.boolean().default(true),
  copyCurriculums: z.boolean().default(true),
  copyPeriodTemplates: z.boolean().default(true),
  copyTeacherAssignmentDrafts: z.boolean().default(false),
}).strict().refine((d) => d.sourceSessionId !== d.targetSessionId, {
  message: "sourceSessionId and targetSessionId must be different",
});

export const DEFAULT_GRADE_STAGE_CATALOG = [
  { code: "PG", name: "Play Group", stage: "PRE_PRIMARY", displayOrder: 1 },
  { code: "NUR", name: "Nursery", stage: "PRE_PRIMARY", displayOrder: 2 },
  { code: "LKG", name: "LKG", stage: "PRE_PRIMARY", displayOrder: 3 },
  { code: "UKG", name: "UKG", stage: "PRE_PRIMARY", displayOrder: 4 },
  { code: "C01", name: "Class 1", stage: "PRIMARY", displayOrder: 5 },
  { code: "C02", name: "Class 2", stage: "PRIMARY", displayOrder: 6 },
  { code: "C03", name: "Class 3", stage: "PRIMARY", displayOrder: 7 },
  { code: "C04", name: "Class 4", stage: "PRIMARY", displayOrder: 8 },
  { code: "C05", name: "Class 5", stage: "PRIMARY", displayOrder: 9 },
  { code: "C06", name: "Class 6", stage: "MIDDLE", displayOrder: 10 },
  { code: "C07", name: "Class 7", stage: "MIDDLE", displayOrder: 11 },
  { code: "C08", name: "Class 8", stage: "MIDDLE", displayOrder: 12 },
  { code: "C09", name: "Class 9", stage: "SECONDARY", displayOrder: 13 },
  { code: "C10", name: "Class 10", stage: "SECONDARY", displayOrder: 14 },
  { code: "C11", name: "Class 11", stage: "SENIOR_SECONDARY", displayOrder: 15 },
  { code: "C12", name: "Class 12", stage: "SENIOR_SECONDARY", displayOrder: 16 },
] as const;

export const DEFAULT_SUBJECT_CATALOG = [
  { code: "MATH", name: "Mathematics", shortName: "Math", category: "CORE", colorHex: "#4F46E5", hasPractical: false },
  { code: "ENG", name: "English", shortName: "Eng", category: "LANGUAGE", colorHex: "#0284C7", hasPractical: false },
  { code: "HIN", name: "Hindi", shortName: "Hin", category: "LANGUAGE", colorHex: "#D97706", hasPractical: false },
  { code: "SCI", name: "Science", shortName: "Sci", category: "CORE", colorHex: "#059669", hasPractical: true },
  { code: "PHY", name: "Physics", shortName: "Phy", category: "PRACTICAL", colorHex: "#0D9488", hasPractical: true },
  { code: "CHEM", name: "Chemistry", shortName: "Chem", category: "PRACTICAL", colorHex: "#7C3AED", hasPractical: true },
  { code: "BIO", name: "Biology", shortName: "Bio", category: "PRACTICAL", colorHex: "#16A34A", hasPractical: true },
  { code: "SOC", name: "Social Science", shortName: "SST", category: "CORE", colorHex: "#B45309", hasPractical: false },
  { code: "CS", name: "Computer Science", shortName: "CS", category: "ELECTIVE", colorHex: "#2563EB", hasPractical: true },
  { code: "PE", name: "Physical Education", shortName: "PE", category: "ACTIVITY", colorHex: "#DC2626", hasPractical: false },
  { code: "ART", name: "Art & Design", shortName: "Art", category: "CO_CURRICULAR", colorHex: "#DB2777", hasPractical: false },
] as const;
