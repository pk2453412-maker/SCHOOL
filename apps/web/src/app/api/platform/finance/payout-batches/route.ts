import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createPartnerPayoutBatch, listPartnerPayoutBatches } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listPartnerPayoutBatches(actor)); }
  catch (error) { return respondSalesApiError(error, "PAYOUT_BATCHES_FAILED", "Could not load payout batches."); }
}

export async function POST(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createPartnerPayoutBatch(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "PAYOUT_BATCH_CREATE_FAILED", "Could not prepare this payout batch."); }
}
