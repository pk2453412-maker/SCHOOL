import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { listPartnerFinancialTransactions } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listPartnerFinancialTransactions(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_TRANSACTIONS_FAILED", "Could not load financial transactions."); }
}
