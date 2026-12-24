import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createPartnerFinancialDispute, listPartnerFinancialDisputes } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listPartnerFinancialDisputes(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_DISPUTES_FAILED", "Could not load your financial disputes."); }
}

export async function POST(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createPartnerFinancialDispute(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "PARTNER_DISPUTE_CREATE_FAILED", "Could not create this dispute."); }
}
