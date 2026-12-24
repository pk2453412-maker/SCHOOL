import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getSalesPartnerProfile, updateSalesPartnerProfile } from "@/server/marketing/sales-partner-profile.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await getSalesPartnerProfile(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_PROFILE_FAILED", "Could not load this Sales Partner profile."); }
}

export async function PATCH(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await updateSalesPartnerProfile(actor, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_PROFILE_UPDATE_FAILED", "Could not update this Sales Partner profile."); }
}
