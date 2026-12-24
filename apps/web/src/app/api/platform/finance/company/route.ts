import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getCompanyFinanceOverview } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try {
    return successResponse(await getCompanyFinanceOverview(actor,
      request.nextUrl.searchParams.get("from"), request.nextUrl.searchParams.get("through")));
  } catch (error) {
    return respondSalesApiError(error, "COMPANY_FINANCE_OVERVIEW_FAILED", "Could not load the company finance overview.");
  }
}
