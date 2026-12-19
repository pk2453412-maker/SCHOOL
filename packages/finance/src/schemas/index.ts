import { z } from "zod";

export const uuidSchema = z.string().uuid();
export const currencyCodeSchema = z.enum(["INR", "USD", "EUR", "GBP", "AED", "SGD"]);
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}/);
export const minorAmountStringSchema = z.string().regex(/^\d{1,18}$/);
export const decimalMoneyInputSchema = z.string().regex(/^\d+(?:\.\d{1,2})?$/);

export const financialYearCreateSchema = z.object({
  code: z.string().trim().min(2).max(24),
  name: z.string().trim().min(3).max(80),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  currency: currencyCodeSchema.optional(),
});

export const accountingPeriodActionSchema = z.object({
  action: z.enum(["CLOSE", "REOPEN", "MARK_UNDER_REVIEW"]),
  reason: z.string().trim().min(5).max(500).optional(),
});

export const chartOfAccountCreateSchema = z.object({
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(160),
  type: z.enum(["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"]),
  parentAccountId: uuidSchema.nullable().optional(),
  openingBalanceDecimal: decimalMoneyInputSchema.optional(),
  openingBalanceSide: z.enum(["DEBIT", "CREDIT"]).optional(),
});

export const manualJournalLineSchema = z.object({
  accountId: uuidSchema,
  branchId: uuidSchema.nullable().optional(),
  costCenterId: uuidSchema.nullable().optional(),
  description: z.string().trim().max(240).optional(),
  debitDecimal: decimalMoneyInputSchema.optional(),
  creditDecimal: decimalMoneyInputSchema.optional(),
});

export const manualJournalCreateSchema = z.object({
  transactionDate: isoDateSchema,
  branchId: uuidSchema.nullable().optional(),
  costCenterId: uuidSchema.nullable().optional(),
  description: z.string().trim().min(3).max(400),
  lines: z.array(manualJournalLineSchema).min(2),
});

export const feeCategoryCreateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(400).optional(),
  frequency: z.enum(["ONE_TIME", "MONTHLY", "QUARTERLY", "HALF_YEARLY", "ANNUAL", "CUSTOM"]),
  isOptional: z.boolean().default(false),
  isRefundable: z.boolean().default(false),
  applicableGrades: z.array(z.string()).default([]),
  incomeAccountId: uuidSchema.nullable().optional(),
  liabilityAccountId: uuidSchema.nullable().optional(),
});

export const feeStructureCreateSchema = z.object({
  academicSessionId: uuidSchema,
  branchId: uuidSchema,
  gradeLevelId: uuidSchema.nullable().optional(),
  academicClassId: uuidSchema.nullable().optional(),
  streamId: uuidSchema.nullable().optional(),
  code: z.string().trim().min(2).max(48),
  name: z.string().trim().min(3).max(180),
  studentCategory: z.string().trim().max(48).optional(),
  effectiveFrom: isoDateSchema,
  effectiveTo: isoDateSchema.nullable().optional(),
  items: z.array(
    z.object({
      feeCategoryId: uuidSchema,
      amountDecimal: decimalMoneyInputSchema,
      isOptional: z.boolean().default(false),
      displayOrder: z.number().int().min(0).default(0),
    }),
  ).min(1),
  installments: z.array(
    z.object({
      label: z.string().trim().min(2).max(80),
      dueDate: isoDateSchema,
      percentageBps: z.number().int().positive().max(10000),
      graceDays: z.number().int().min(0).max(90).default(7),
      lateFeeEligible: z.boolean().default(true),
    }),
  ).optional(),
});

export const feeAssignmentCreateSchema = z.object({
  feeStructureId: uuidSchema,
  academicSessionId: uuidSchema,
  studentIds: z.array(uuidSchema).min(1).max(500),
  optedInCategoryIds: z.array(uuidSchema).default([]),
  discountId: uuidSchema.nullable().optional(),
  overrideReason: z.string().trim().max(400).optional(),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
});

export const invoiceGenerateSchema = z.object({
  academicSessionId: uuidSchema,
  branchId: uuidSchema,
  billingPeriodKey: z.string().trim().min(3).max(64),
  dueDate: isoDateSchema,
  studentIds: z.array(uuidSchema).optional(),
  feeStructureId: uuidSchema.optional(),
  issueImmediately: z.boolean().default(true),
});

export const feePaymentCreateSchema = z.object({
  studentId: uuidSchema,
  branchId: uuidSchema,
  amountDecimal: decimalMoneyInputSchema,
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "CARD", "OTHER"]),
  externalReference: z.string().trim().max(120).optional(),
  chequeNumber: z.string().trim().max(40).optional(),
  chequeBankName: z.string().trim().max(120).optional(),
  bankAccountId: uuidSchema.nullable().optional(),
  cashRegisterSessionId: uuidSchema.nullable().optional(),
  idempotencyKey: z.string().trim().min(6).max(120),
  allocations: z.array(
    z.object({
      invoiceId: uuidSchema,
      feeCategoryId: uuidSchema.nullable().optional(),
      amountDecimal: decimalMoneyInputSchema,
    }),
  ).default([]),
  verifyImmediately: z.boolean().default(false),
});

export const feeRefundCreateSchema = z.object({
  paymentId: uuidSchema,
  amountDecimal: decimalMoneyInputSchema,
  refundReason: z.enum([
    "EXCESS_PAYMENT",
    "DUPLICATE_PAYMENT",
    "CANCELLED_ADMISSION",
    "SECURITY_DEPOSIT_RETURN",
    "OTHER_AUTHORIZED",
  ]),
  reasonNotes: z.string().trim().min(5).max(500),
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "CARD", "OTHER"]).default("BANK_TRANSFER"),
});

export const expenseCreateSchema = z.object({
  expenseCategoryId: uuidSchema,
  vendorId: uuidSchema.nullable().optional(),
  branchId: uuidSchema,
  costCenterId: uuidSchema.nullable().optional(),
  transactionDate: isoDateSchema,
  amountDecimal: decimalMoneyInputSchema,
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "CARD", "OTHER"]),
  description: z.string().trim().min(3).max(500),
  billReference: z.string().trim().max(80).optional(),
});

export const bankAccountCreateSchema = z.object({
  accountId: uuidSchema,
  branchId: uuidSchema.nullable().optional(),
  label: z.string().trim().min(2).max(160),
  bankName: z.string().trim().min(2).max(160),
  accountNumber: z.string().trim().min(4).max(32),
  routingCode: z.string().trim().min(4).max(32).optional(),
  openingBalanceDecimal: decimalMoneyInputSchema.default("0"),
});

export const bankReconciliationActionSchema = z.object({
  bankAccountId: uuidSchema,
  statementId: uuidSchema,
  matches: z.array(
    z.object({
      statementTransactionId: uuidSchema,
      matchedEntityType: z.enum(["JOURNAL_LINE", "FEE_PAYMENT", "EXPENSE", "VENDOR_PAYMENT", "BANK_TRANSFER"]),
      matchedEntityId: uuidSchema,
      matchedAmountDecimal: decimalMoneyInputSchema,
    }),
  ).min(1),
});

export const onlineCheckoutSchema = z.object({
  studentId: uuidSchema,
  invoiceId: uuidSchema,
  provider: z.enum(["RAZORPAY", "CASHFREE"]),
  idempotencyKey: z.string().trim().min(6).max(120),
  amountMinor: z.string().regex(/^\d{1,12}$/).optional(),
});
