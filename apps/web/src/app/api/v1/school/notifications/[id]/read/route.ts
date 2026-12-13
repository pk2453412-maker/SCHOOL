import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { markSchoolNotificationRead } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { id } = await context.params;
    return successResponse(await markSchoolNotificationRead(actor, id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
