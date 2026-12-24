import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { cancelPartnerWithdrawal, getPartnerWithdrawalDetail } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ withdrawalId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await getPartnerWithdrawalDetail(actor, (await context.params).withdrawalId)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_WITHDRAWAL_FAILED", "Could not load this withdrawal request."); }
}

export async function DELETE(_request: Request, context: { params: Promise<{ withdrawalId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await cancelPartnerWithdrawal(actor, (await context.params).withdrawalId)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_WITHDRAWAL_CANCEL_FAILED", "Could not cancel this withdrawal request."); }
}
