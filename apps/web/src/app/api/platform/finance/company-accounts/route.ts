import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createCompanyFinancialAccount } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createCompanyFinancialAccount(actor, parsed.data), 201); }
  catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") return errorResponse("ACCOUNT_EXISTS", "A company account already uses that code.", 409);
    return respondSalesApiError(error, "COMPANY_ACCOUNT_CREATE_FAILED", "Could not save the company account.");
  }
}
