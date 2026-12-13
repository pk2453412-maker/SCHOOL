import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolBillingOverview, SchoolBillingError } from "@/server/school/school-billing.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    return successResponse(await getSchoolBillingOverview(actor));
  } catch (error) {
    if (error instanceof SchoolBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
