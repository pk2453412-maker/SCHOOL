import { z } from "zod";
import { decimalMoneyInputSchema, isoDateSchema, uuidSchema } from "@arclivo/finance/schemas";

export const payrollPeriodCreateSchema = z.object({
  branchId: uuidSchema.nullable().optional(),
  periodCode: z.string().trim().min(4).max(24),
  label: z.string().trim().min(3).max(80),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  paymentDate: isoDateSchema,
  payFrequency: z.enum(["MONTHLY", "BIWEEKLY", "WEEKLY"]).default("MONTHLY"),
});

export const payrollRunCreateSchema = z.object({
  periodId: uuidSchema,
  branchId: uuidSchema.nullable().optional(),
  runType: z.enum(["REGULAR", "ADJUSTMENT", "FINAL_SETTLEMENT"]).default("REGULAR"),
  prorationBasis: z.enum(["CALENDAR_DAYS", "SCHEDULED_WORKING_DAYS", "FIXED_CONTRACTUAL"]).default("CALENDAR_DAYS"),
});

export const payrollAdjustmentCreateSchema = z.object({
  employeeId: uuidSchema,
  periodId: uuidSchema,
  category: z.enum(["BONUS", "INCENTIVE", "ARREARS", "OVERTIME", "REIMBURSEMENT", "RECOVERY", "CORRECTION"]),
  direction: z.enum(["EARNING", "DEDUCTION"]),
  amountDecimal: decimalMoneyInputSchema,
  reason: z.string().trim().min(5).max(400),
});

export const salaryAdvanceCreateSchema = z.object({
  employeeId: uuidSchema,
  principalDecimal: decimalMoneyInputSchema,
  monthlyRecoveryDecimal: decimalMoneyInputSchema,
  installmentCount: z.number().int().min(1).max(60),
  reason: z.string().trim().min(5).max(400),
});

export const payrollDisbursementCreateSchema = z.object({
  runId: uuidSchema,
  method: z.enum(["BANK_TRANSFER", "CASH", "BANK_FILE_EXPORT"]),
  bankAccountId: uuidSchema.nullable().optional(),
  externalReference: z.string().trim().max(120).optional(),
  employeeIds: z.array(uuidSchema).optional(),
  executeLiveBankTransfer: z.boolean().default(false),
});

export const statutoryRuleConfigureSchema = z.object({
  ruleCode: z.string().trim().min(2).max(48),
  jurisdiction: z.string().trim().min(2).max(64),
  effectiveFrom: isoDateSchema,
  effectiveTo: isoDateSchema.nullable().optional(),
  employeeRateBps: z.number().int().min(0).max(5000).default(0),
  employerRateBps: z.number().int().min(0).max(5000).default(0),
  wageCeilingDecimal: decimalMoneyInputSchema.optional(),
  isExemptReviewed: z.boolean().default(false),
  reviewerNote: z.string().trim().min(5).max(400),
});
