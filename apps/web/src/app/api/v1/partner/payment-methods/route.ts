import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { addPartnerPaymentMethod, getPartnerWallet } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse((await getPartnerWallet(actor)).paymentMethods); }
  catch (error) { return respondSalesApiError(error, "PARTNER_PAYMENT_METHODS_FAILED", "Could not load payment methods."); }
}

export async function POST(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await addPartnerPaymentMethod(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "PARTNER_PAYMENT_METHOD_CREATE_FAILED", "Could not add the payment method."); }
}
