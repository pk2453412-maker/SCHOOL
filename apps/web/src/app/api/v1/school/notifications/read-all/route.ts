import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { markAllSchoolNotificationsRead } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export async function POST() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    return successResponse(await markAllSchoolNotificationsRead(actor));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
