import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { listAdminPartnerPaymentMethods } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listAdminPartnerPaymentMethods(actor)); }
  catch (error) { return respondSalesApiError(error, "ADMIN_PAYMENT_METHODS_FAILED", "Could not load partner payment methods."); }
}
