import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { excludePartnerPayoutBatchItem } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ batchId: string; itemId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const params = await context.params;
  try { return successResponse(await excludePartnerPayoutBatchItem(actor, params.batchId, params.itemId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "PAYOUT_BATCH_ITEM_UPDATE_FAILED", "Could not exclude this payout item."); }
}
