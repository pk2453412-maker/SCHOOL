import { z } from "zod";
import { billingCycles } from "../billing-periods";

const minorString = z.string().max(19).refine(
  (value) => /^(0|[1-9]\d*)$/.test(value) &&
    BigInt(value) <= 9_223_372_036_854_775_807n,
  "Value must be a non-negative PostgreSQL BIGINT string",
);

export const billingProfileInputSchema = z.object({
  legalName: z.string().trim().min(1).max(240),
  contactName: z.string().trim().min(1).max(160).optional(),
  email: z.email().max(254).optional(),
  phone: z.string().trim().max(40).optional(),
  addressLine1: z.string().trim().min(1).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(120),
  stateProvince: z.string().trim().min(1).max(120),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  postalCode: z.string().trim().min(1).max(24),
  gstin: z.string().trim().regex(/^[0-9A-Z]{15}$/).optional(),
  taxConfig: z.record(z.string().max(80), z.union([z.string().max(500), z.number(), z.boolean(), z.null()])).default({}),
}).strict();

export const createSubscriptionInputSchema = z.object({
  schoolId: z.uuid(),
  planVersionId: z.uuid(),
  billingCycle: z.enum(billingCycles),
  startTrial: z.boolean().default(false),
  trialDays: z.number().int().min(1).max(365).optional(),
  negotiatedPriceMinor: minorString.refine((value) => value !== "0").optional(),
  reason: z.string().trim().min(1).max(500),
}).strict();

export const invoiceIssueInputSchema = z.object({
  invoiceId: z.uuid(),
  reason: z.string().trim().min(1).max(500),
  dueDate: z.iso.datetime({ offset: true }).optional(),
}).strict();

export const manualPaymentInputSchema = z.object({
  schoolId: z.uuid(),
  invoiceId: z.uuid(),
  amountMinor: minorString,
  currency: z.string().regex(/^[A-Z]{3}$/),
  paymentMethod: z.enum(["CASH","UPI","BANK_TRANSFER","NEFT","RTGS","CHEQUE","OTHER"]),
  paymentDate: z.iso.datetime({ offset: true }),
  transactionRef: z.string().trim().min(1).max(128).optional(),
  internalNotes: z.string().trim().max(1000).optional(),
  proofAssetId: z.uuid().optional(),
}).strict();
