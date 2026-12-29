import { z } from "zod";

const uuidSchema = z.string().uuid();
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/);
const codeSchema = z.string().trim().min(1).max(32).regex(/^[A-Za-z0-9_-]+$/);

export const studentAttendanceStatusSchema = z.enum([
  "NOT_MARKED",
  "PRESENT",
  "ABSENT",
  "LATE",
  "HALF_DAY",
  "APPROVED_LEAVE",
  "EXCUSED_ABSENCE",
  "NOT_REQUIRED",
]);

export const employeeAttendanceStatusSchema = z.enum([
  "NOT_MARKED",
  "PRESENT",
  "ABSENT",
  "LATE",
  "HALF_DAY",
  "PAID_LEAVE",
  "UNPAID_LEAVE",
  "HOLIDAY",
  "WEEKLY_OFF",
  "ON_DUTY",
  "INCOMPLETE_CHECK_OUT",
  "NOT_REQUIRED",
]);

export const createAttendancePolicySchema = z.object({
  branchId: uuidSchema.nullish(),
  academicSessionId: uuidSchema.nullish(),
  gradeLevelId: uuidSchema.nullish(),
  departmentId: uuidSchema.nullish(),
  workShiftId: uuidSchema.nullish(),
  targetScope: z
    .enum(["SCHOOL", "BRANCH", "GRADE_LEVEL", "EMPLOYEE_CATEGORY", "DEPARTMENT", "SHIFT"])
    .default("SCHOOL"),
  audience: z.enum(["STUDENT", "EMPLOYEE"]).default("STUDENT"),
  name: z.string().trim().min(2).max(140),
  recordingMethod: z
    .enum(["DAILY_ONLY", "PERIOD_ONLY", "DAILY_AND_PERIOD", "POLICY_DERIVED_FROM_PERIODS"])
    .default("DAILY_ONLY"),
  lateThresholdMinutes: z.number().int().min(0).max(240).default(15),
  earlyDepartureThresholdMinutes: z.number().int().min(0).max(240).default(15),
  minWorkingMinutes: z.number().int().min(30).max(1440).default(240),
  halfDayThresholdMinutes: z.number().int().min(30).max(720).default(180),
  gracePeriodMinutes: z.number().int().min(0).max(120).default(10),
  correctionWindowDays: z.number().int().min(1).max(90).default(7),
  submissionDeadlineTime: timeSchema.default("17:00"),
  presentWeightForLateHundredths: z.number().int().min(0).max(100).default(100),
  halfDayWeightHundredths: z.number().int().min(0).max(100).default(50),
  countApprovedLeaveAsPresent: z.boolean().default(false),
  countExcusedAsPresent: z.boolean().default(true),
  lowAttendanceAlertPercent: z.number().int().min(1).max(100).default(75),
  overtimeEligible: z.boolean().default(false),
  effectiveFrom: isoDateSchema.optional(),
  effectiveTo: isoDateSchema.nullish(),
}).strict();

export const createEmployeeWorkShiftSchema = z.object({
  branchId: uuidSchema,
  code: codeSchema,
  name: z.string().trim().min(2).max(100),
  startTime: timeSchema,
  endTime: timeSchema,
  isOvernight: z.boolean().default(false),
  breakMinutes: z.number().int().min(0).max(240).default(30),
  graceMinutes: z.number().int().min(0).max(120).default(10),
  workingWeekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).default([1, 2, 3, 4, 5]),
  applicableCategories: z.array(z.string().trim().max(48)).max(20).default([]),
  effectiveFrom: isoDateSchema.optional(),
  effectiveTo: isoDateSchema.nullish(),
}).strict();

export const assignEmployeeShiftSchema = z.object({
  branchId: uuidSchema,
  employeeId: uuidSchema,
  workShiftId: uuidSchema,
  assignmentKind: z.enum(["PERMANENT", "TEMPORARY", "ROTATING"]).default("PERMANENT"),
  effectiveFrom: isoDateSchema,
  effectiveTo: isoDateSchema.nullish(),
}).strict();

export const markStudentDailyAttendanceBatchSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  academicClassId: uuidSchema,
  sectionId: uuidSchema.nullish(),
  attendanceDate: isoDateSchema,
  source: z.enum(["MANUAL_TEACHER", "QR_CHALLENGE", "OFFLINE_SYNC"]).default("MANUAL_TEACHER"),
  submitImmediately: z.boolean().default(false),
  expectedVersion: z.number().int().min(0).optional(),
  expectedRevisionToken: z.string().trim().min(1).max(64).optional(),
  records: z.array(
    z.object({
      studentId: uuidSchema,
      studentEnrollmentId: uuidSchema,
      status: studentAttendanceStatusSchema,
      lateMinutes: z.number().int().min(0).max(360).default(0),
      remarks: z.string().trim().max(400).optional(),
    }).strict(),
  ).min(1).max(1500),
}).strict();

export const transitionStudentAttendanceSessionSchema = z.object({
  sessionId: uuidSchema,
  action: z.enum(["SUBMIT", "FINALIZE", "REOPEN"]),
  reason: z.string().trim().max(500).optional(),
  expectedVersion: z.number().int().min(0).optional(),
  expectedRevisionToken: z.string().trim().min(1).max(64).optional(),
}).strict();

export const markStudentPeriodAttendanceBatchSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema,
  academicClassId: uuidSchema,
  sectionId: uuidSchema.nullish(),
  teachingGroupId: uuidSchema.nullish(),
  timetableEntryId: uuidSchema,
  timetableVersionId: uuidSchema,
  subjectId: uuidSchema,
  attendanceDate: isoDateSchema,
  conductedByEmployeeId: uuidSchema.nullish(),
  submitImmediately: z.boolean().default(true),
  expectedVersion: z.number().int().min(0).optional(),
  expectedRevisionToken: z.string().trim().min(1).max(64).optional(),
  records: z.array(
    z.object({
      studentId: uuidSchema,
      studentEnrollmentId: uuidSchema,
      status: studentAttendanceStatusSchema,
      lateMinutes: z.number().int().min(0).max(360).default(0),
      remarks: z.string().trim().max(400).optional(),
    }).strict(),
  ).min(1).max(1500),
}).strict();

export const recordEmployeePunchSchema = z.object({
  branchId: uuidSchema,
  employeeId: uuidSchema,
  attendanceDate: isoDateSchema,
  eventType: z.enum(["CHECK_IN", "CHECK_OUT", "BREAK_START", "BREAK_END"]),
  source: z
    .enum(["MANUAL_HR", "SELF_PORTAL", "QR_CHALLENGE", "DEVICE_ADAPTER", "SIMULATED_DEVICE", "OFFLINE_SYNC"])
    .default("MANUAL_HR"),
  sourceEventId: z.string().trim().min(4).max(120),
  deviceRecordedAt: z.string().datetime().optional(),
  notes: z.string().trim().max(300).optional(),
}).strict();

export const createQrAttendanceSessionSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema.nullish(),
  targetKind: z.enum(["EMPLOYEE", "STUDENT_DAILY", "STUDENT_PERIOD"]).default("EMPLOYEE"),
  classSectionId: uuidSchema.nullish(),
  timetableEntryId: uuidSchema.nullish(),
  ttlSeconds: z.number().int().min(30).max(3600).default(300),
}).strict();

export const verifyQrAttendanceScanSchema = z.object({
  token: z.string().trim().min(16).max(1024),
  entityId: uuidSchema,
}).strict();

export const createAttendanceCorrectionSchema = z.object({
  branchId: uuidSchema,
  targetDomain: z.enum(["STUDENT_DAILY", "STUDENT_PERIOD", "EMPLOYEE_DAILY"]),
  targetRecordId: uuidSchema,
  attendanceDate: isoDateSchema,
  requestedStatus: z.string().trim().min(2).max(32),
  requestedCheckIn: z.string().datetime().nullish(),
  requestedCheckOut: z.string().datetime().nullish(),
  reason: z.string().trim().min(4).max(500),
}).strict();

export const finalizeMonthlyAttendanceSchema = z.object({
  branchId: uuidSchema,
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
  allowWithExceptions: z.boolean().default(false),
}).strict();
