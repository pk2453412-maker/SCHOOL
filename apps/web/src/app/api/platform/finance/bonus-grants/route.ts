import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { grantPartnerBonus } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await grantPartnerBonus(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "ADMIN_BONUS_GRANT_FAILED", "Could not grant this partner bonus."); }
}
