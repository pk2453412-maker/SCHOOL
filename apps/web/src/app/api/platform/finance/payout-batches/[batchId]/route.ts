import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { updatePartnerPayoutBatch } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ batchId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await updatePartnerPayoutBatch(actor, (await context.params).batchId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "PAYOUT_BATCH_UPDATE_FAILED", "Could not update this payout batch."); }
}
