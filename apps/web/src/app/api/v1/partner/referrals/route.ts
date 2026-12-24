import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getSalesPartnerReferralSummary } from "@/server/marketing/sales-partner-profile.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await getSalesPartnerReferralSummary(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_REFERRALS_FAILED", "Could not load partner referral activity."); }
}
