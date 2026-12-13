import { NextRequest } from "next/server";
import { z } from "zod";
import { decimalMoneyInputSchema, isoDateSchema, uuidSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { createBankAccountRecord, recordBankContraTransfer } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const bankCreateSchema = z.object({
  kind: z.literal("BANK_ACCOUNT").optional(),
  accountId: uuidSchema,
  branchId: uuidSchema.nullable().optional(),
  label: z.string().trim().min(2).max(160),
  bankName: z.string().trim().min(2).max(160),
  accountNumber: z.string().trim().min(4).max(32),
  routingCode: z.string().trim().min(4).max(32).optional(),
  openingBalanceDecimal: decimalMoneyInputSchema.optional(),
});

const contraTransferSchema = z.object({
  kind: z.literal("CONTRA_TRANSFER"),
  fromBankAccountId: uuidSchema,
  toBankAccountId: uuidSchema,
  amountDecimal: decimalMoneyInputSchema,
  transferDate: isoDateSchema,
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const raw = (await req.json()) as Record<string, unknown>;
    if (raw.kind === "CONTRA_TRANSFER") {
      const parsed = contraTransferSchema.parse(raw);
      const transfer = await recordBankContraTransfer(parsed);
      return successResponse({ transfer }, 201);
    }
    const parsed = bankCreateSchema.parse(raw);
    const bankAccount = await createBankAccountRecord(parsed);
    return successResponse({ bankAccount }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
