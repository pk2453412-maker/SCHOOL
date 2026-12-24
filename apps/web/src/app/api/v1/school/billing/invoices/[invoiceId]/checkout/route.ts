import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { createSchoolInvoiceCheckout } from "@/server/school/school-billing-gateway.service";
import { SchoolBillingError } from "@/server/school/school-billing.service";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ invoiceId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to start invoice checkout.", 401);
  try {
    return successResponse(await createSchoolInvoiceCheckout(actor, (await params).invoiceId), 201);
  } catch (error) {
    if (error instanceof SchoolBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
