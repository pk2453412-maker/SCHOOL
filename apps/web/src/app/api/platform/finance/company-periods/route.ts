import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createCompanyFinancialPeriod, listCompanyFinancialPeriods } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listCompanyFinancialPeriods(actor)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_FINANCIAL_PERIODS_FAILED", "Could not load company financial periods."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createCompanyFinancialPeriod(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "COMPANY_FINANCIAL_PERIOD_CREATE_FAILED", "Could not create the company financial period."); }
}
