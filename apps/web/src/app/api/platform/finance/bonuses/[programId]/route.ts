import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { setPartnerBonusProgramActive } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ programId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await setPartnerBonusProgramActive(actor, (await context.params).programId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "ADMIN_BONUS_PROGRAM_UPDATE_FAILED", "Could not update this bonus program."); }
}
