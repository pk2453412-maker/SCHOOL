import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getSchoolSetupChecklistData } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const ws = await resolveSchoolWorkspaceContext({ actor });
    if (ws.status !== "READY") {
      return errorResponse(ws.status, ws.message, ws.status === "UNAUTHENTICATED" ? 401 : 403);
    }
    const perms = new Set(ws.context.permissions);
    if (
      !perms.has("settings.view") &&
      !perms.has("school.activity.view") &&
      !perms.has("school.tasks.view") &&
      !perms.has("audit_logs.view")
    ) {
      return errorResponse(
        "FORBIDDEN",
        "You are not authorized to view school setup progress.",
        403,
      );
    }
    return successResponse(await getSchoolSetupChecklistData({ workspace: ws }));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
