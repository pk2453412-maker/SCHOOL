import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { updateCompanyTaxRecord } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ taxRecordId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { taxRecordId } = await context.params;
  try { return successResponse(await updateCompanyTaxRecord(actor, taxRecordId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_TAX_RECORD_UPDATE_FAILED", "Could not update the company tax record."); }
}
