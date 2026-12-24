import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getPartnerCommissionEvent } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ commissionId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await getPartnerCommissionEvent(actor, (await context.params).commissionId)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_COMMISSION_FAILED", "Could not load this commission record."); }
}
