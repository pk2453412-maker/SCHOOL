import { listUserSchoolWorkspacesByUserId } from "@arclivo/auth";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  }
  try {
    const [schools, selfService] = await Promise.all([
      listUserSchoolWorkspacesByUserId(verified.actor.userId, verified.actor.schoolId),
      getSelfServiceHome(),
    ]);
    return successResponse({
      schools,
      availableRoles: selfService.availableWorkspaces,
      identities: selfService.identities,
      teacherAccess: selfService.teacherAccess,
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
