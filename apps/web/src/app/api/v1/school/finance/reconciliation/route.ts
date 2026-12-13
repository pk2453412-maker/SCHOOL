import { NextRequest } from "next/server";
import { z } from "zod";
import { bankReconciliationActionSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import {
  confirmBankReconciliation,
  getCashbookAndBankbook,
  importBankStatementAndSuggestMatches,
} from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const data = await getCashbookAndBankbook({
      branchId: req.nextUrl.searchParams.get("branchId"),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

const importSchema = z.object({
  mode: z.literal("IMPORT_STATEMENT"),
  bankAccountId: z.string().uuid(),
  statementReference: z.string().trim().min(2).max(80),
  fileName: z.string().trim().min(3).max(160),
  csvText: z.string().optional(),
  fileBytesBase64: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const raw = (await req.json()) as Record<string, unknown>;
    if (raw.mode === "IMPORT_STATEMENT") {
      const parsed = importSchema.parse(raw);
      const res = await importBankStatementAndSuggestMatches(parsed);
      return successResponse(res, 201);
    }
    const parsed = bankReconciliationActionSchema.parse(raw);
    const res = await confirmBankReconciliation(parsed);
    return successResponse(res, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
