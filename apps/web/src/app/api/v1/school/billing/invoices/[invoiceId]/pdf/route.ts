import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";
import { invoicePdfResponse } from "@/server/billing/invoice-document";
import { getSchoolInvoicePdf, SchoolBillingError } from "@/server/school/school-billing.service";

export async function GET(_request: Request, { params }: { params: Promise<{ invoiceId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to download your school's invoice.", 401);
  try {
    const invoice = await getSchoolInvoicePdf(actor, (await params).invoiceId);
    return invoicePdfResponse(invoice.number, invoice.bytes);
  } catch (error) {
    if (error instanceof SchoolBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
