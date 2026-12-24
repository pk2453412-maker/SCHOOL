import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { setPartnerDefaultPaymentMethod } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function PATCH(_request: Request, context: { params: Promise<{ methodId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try {
    return successResponse(await setPartnerDefaultPaymentMethod(actor, (await context.params).methodId));
  } catch (error) { return respondSalesApiError(error, "PARTNER_PAYMENT_METHOD_UPDATE_FAILED", "Could not update the payment method."); }
}
