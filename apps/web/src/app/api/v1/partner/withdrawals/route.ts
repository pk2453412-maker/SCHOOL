import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createPartnerWithdrawal, listPartnerWithdrawals } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listPartnerWithdrawals(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_WITHDRAWALS_FAILED", "Could not load withdrawal requests."); }
}

export async function POST(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createPartnerWithdrawal(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "PARTNER_WITHDRAWAL_CREATE_FAILED", "Could not create the withdrawal request."); }
}
