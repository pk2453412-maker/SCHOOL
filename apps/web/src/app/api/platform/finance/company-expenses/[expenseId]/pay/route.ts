import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { payCompanyExpense } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ expenseId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { expenseId } = await context.params;
  try { return successResponse(await payCompanyExpense(actor, expenseId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_EXPENSE_PAYMENT_FAILED", "Could not record the company expense payment."); }
}
