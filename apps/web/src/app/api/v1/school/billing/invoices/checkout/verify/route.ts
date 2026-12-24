import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { verifySchoolInvoiceCheckout } from "@/server/school/school-billing-gateway.service";
import { SchoolBillingError } from "@/server/school/school-billing.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to verify invoice payment.", 401);
  try {
    return successResponse(await verifySchoolInvoiceCheckout(actor, await request.json()));
  } catch (error) {
    if (error instanceof SchoolBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
