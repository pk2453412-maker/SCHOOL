import { invoicePdfResponse } from "@/server/billing/invoice-document";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";
import { getPlatformInvoicePdf, PlatformBillingError } from "@/server/platform/platform-billing.service";

export async function GET(_request: Request, { params }: { params: Promise<{ invoiceId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to download this invoice.", 401);
  try {
    const pdf = await getPlatformInvoicePdf(actor, (await params).invoiceId);
    return invoicePdfResponse(pdf.number, pdf.bytes);
  } catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
