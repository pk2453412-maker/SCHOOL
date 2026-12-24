import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { reviewPartnerPaymentMethod } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ methodId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await reviewPartnerPaymentMethod(actor, (await context.params).methodId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "ADMIN_PAYMENT_METHOD_REVIEW_FAILED", "Could not review this payment destination."); }
}
