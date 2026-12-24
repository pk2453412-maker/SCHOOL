import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { listAdminPartnerFinancialDisputes } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listAdminPartnerFinancialDisputes(actor)); }
  catch (error) { return respondSalesApiError(error, "ADMIN_DISPUTES_FAILED", "Could not load partner financial disputes."); }
}
