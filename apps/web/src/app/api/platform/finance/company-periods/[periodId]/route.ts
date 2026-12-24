import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { transitionCompanyFinancialPeriod } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ periodId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { periodId } = await context.params;
  try { return successResponse(await transitionCompanyFinancialPeriod(actor, periodId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_FINANCIAL_PERIOD_TRANSITION_FAILED", "Could not update the company financial period."); }
}

export async function POST(request: NextRequest, context: { params: Promise<{ periodId: string }> }) {
  return PATCH(request, context);
}
