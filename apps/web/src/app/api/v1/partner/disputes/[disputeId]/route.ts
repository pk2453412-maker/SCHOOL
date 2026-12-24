import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { replyToPartnerFinancialDispute } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ disputeId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await replyToPartnerFinancialDispute(actor, (await context.params).disputeId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_DISPUTE_REPLY_FAILED", "Could not add this dispute reply."); }
}
