import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  resolveSchoolWorkspaceContext,
  updateWorkspaceUiPreference,
} from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const resolved = await resolveSchoolWorkspaceContext();
    if (resolved.status !== "READY") {
      return errorResponse(
        resolved.status,
        resolved.message,
        resolved.status === "UNAUTHENTICATED" ? 401 : 403,
      );
    }
    const response=successResponse(resolved);
    response.headers.set("Cache-Control","private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const body = await request.json().catch(() => null);
    if (!body) return errorResponse("INVALID_INPUT", "Invalid JSON body.", 400);
    return successResponse(await updateWorkspaceUiPreference(actor, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
