import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";
import { invoicePdfResponse } from "@/server/billing/invoice-document";
import { getPlatformPaymentReceipt, PlatformBillingError } from "@/server/platform/platform-billing.service";

export async function GET(_request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to download this receipt.", 401);
  try {
    const receipt = await getPlatformPaymentReceipt(actor, (await params).paymentId);
    return invoicePdfResponse(receipt.number, receipt.bytes);
  } catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
