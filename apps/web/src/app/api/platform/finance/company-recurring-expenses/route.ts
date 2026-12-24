import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createCompanyRecurringExpense, listCompanyRecurringExpenses } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listCompanyRecurringExpenses(actor)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_RECURRING_EXPENSES_FAILED", "Could not load recurring company expenses."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createCompanyRecurringExpense(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "COMPANY_RECURRING_EXPENSE_CREATE_FAILED", "Could not save the recurring expense."); }
}
