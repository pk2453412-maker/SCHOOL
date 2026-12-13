import { z } from "zod";

const uuidSchema = z.string().uuid();
const codeSchema = z.string().trim().min(1).max(32).regex(/^[A-Za-z0-9_-]+$/);
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const DEFAULT_EMPLOYEE_LEAVE_TYPES = [
  { code: "CL", name: "Casual Leave", isPaid: true, allowHalfDay: true, carryForwardEnabled: false },
  { code: "SL", name: "Sick Leave", isPaid: true, allowHalfDay: true, carryForwardEnabled: false },
  { code: "EL", name: "Earned Leave", isPaid: true, allowHalfDay: false, carryForwardEnabled: true },
  { code: "LWP", name: "Unpaid Leave", isPaid: false, allowHalfDay: true, carryForwardEnabled: false },
  { code: "CO", name: "Compensatory Leave", isPaid: true, allowHalfDay: true, carryForwardEnabled: false },
  { code: "EMG", name: "Emergency Leave", isPaid: true, allowHalfDay: true, carryForwardEnabled: false },
  { code: "MAT", name: "Maternity Leave", isPaid: true, allowHalfDay: false, carryForwardEnabled: false },
  { code: "PAT", name: "Paternity Leave", isPaid: true, allowHalfDay: false, carryForwardEnabled: false },
] as const;

export const createLeaveTypeSchema = z.object({
  code: codeSchema,
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional(),
  isPaid: z.boolean().default(true),
  applicableAudience: z.enum(["EMPLOYEE", "STUDENT", "BOTH"]).default("EMPLOYEE"),
  requiresDocument: z.boolean().default(false),
  minDaysHundredths: z.number().int().min(50).max(36500).default(50),
  maxDaysHundredths: z.number().int().min(50).max(36500).default(3000),
  allowHalfDay: z.boolean().default(true),
  carryForwardEnabled: z.boolean().default(false),
}).strict();

export const createLeavePolicySchema = z.object({
  leaveTypeId: uuidSchema,
  name: z.string().trim().min(2).max(140),
  annualEntitlementHundredths: z.number().int().min(0).max(36500).default(1200),
  accrualFrequency: z.enum(["ANNUAL", "MONTHLY", "QUARTERLY", "NONE"]).default("MONTHLY"),
  accrualAmountHundredths: z.number().int().min(0).max(36500).default(100),
  allowDuringProbation: z.boolean().default(true),
  prorateOnJoin: z.boolean().default(true),
  maxConsecutiveDays: z.number().int().min(1).max(365).default(15),
  advanceNoticeDays: z.number().int().min(0).max(180).default(0),
  carryForwardMaxHundredths: z.number().int().min(0).max(36500).default(0),
  countNonWorkingDays: z.boolean().default(false),
  approvalLevels: z.number().int().min(1).max(3).default(1),
  allowSelfApproval: z.boolean().default(false),
  effectiveFrom: isoDateSchema.optional(),
  effectiveTo: isoDateSchema.nullish(),
}).strict();

export const submitLeaveApplicationSchema = z.object({
  branchId: uuidSchema,
  academicSessionId: uuidSchema.nullish(),
  applicantKind: z.enum(["EMPLOYEE", "STUDENT"]).default("EMPLOYEE"),
  employeeId: uuidSchema.nullish(),
  studentId: uuidSchema.nullish(),
  leaveTypeId: uuidSchema,
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  unitDuration: z.enum(["FULL_DAY", "FIRST_HALF", "SECOND_HALF"]).default("FULL_DAY"),
  generalReason: z.string().trim().min(2).max(500),
  handoverNotes: z.string().trim().max(400).optional(),
}).strict().refine((d) => d.startDate <= d.endDate, {
  message: "endDate must be on or after startDate",
}).refine((d) => (d.applicantKind === "EMPLOYEE" ? Boolean(d.employeeId) : Boolean(d.studentId)), {
  message: "Target employeeId or studentId is required matching applicantKind",
});

export const decideLeaveApplicationSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "REQUEST_CHANGES", "WITHDRAW", "CANCEL"]),
  comments: z.string().trim().max(400).optional(),
}).strict();

export const adjustLeaveBalanceSchema = z.object({
  employeeId: uuidSchema,
  leaveTypeId: uuidSchema,
  yearCycle: z.number().int().min(2000).max(2100),
  txType: z.enum(["OPENING", "ACCRUAL", "CARRY_FORWARD", "EXPIRE", "ADJUSTMENT"]),
  deltaHundredths: z.number().int().min(-36500).max(36500),
  idempotencyKey: z.string().trim().min(6).max(140).optional(),
  reason: z.string().trim().min(3).max(300),
}).strict();
