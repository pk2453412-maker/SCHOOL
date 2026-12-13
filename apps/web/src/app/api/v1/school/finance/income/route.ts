import { NextRequest } from "next/server";
import { z } from "zod";
import { decimalMoneyInputSchema, isoDateSchema, uuidSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { recordNonFeeIncome } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const incomeSchema = z.object({
  category: z.string().trim().min(2).max(80),
  payerName: z.string().trim().max(160).optional(),
  description: z.string().trim().min(3).max(400),
  transactionDate: isoDateSchema,
  amountDecimal: decimalMoneyInputSchema,
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "CARD", "OTHER"]),
  accountId: uuidSchema,
  depositAccountId: uuidSchema.nullable().optional(),
  branchId: uuidSchema.nullable().optional(),
  costCenterId: uuidSchema.nullable().optional(),
  restrictedGrant: z.boolean().optional(),
  isInterAccountTransfer: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = incomeSchema.parse(await req.json());
    const income = await recordNonFeeIncome(parsed);
    return successResponse({ income }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
