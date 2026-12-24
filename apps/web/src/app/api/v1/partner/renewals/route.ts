import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { listPartnerRenewals } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listPartnerRenewals(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_RENEWALS_FAILED", "Could not load renewal estimates."); }
}
