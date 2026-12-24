import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { updateSchoolControlProfile } from "@/server/platform/school-control.service";

export async function PATCH(request: Request, { params }: { params: Promise<{ schoolId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage the school profile.", 401);
  const { schoolId } = await params;
  try {
    return successResponse(await updateSchoolControlProfile(actor, schoolId, await request.json().catch(() => null)));
  } catch (error) {
    return respondPlatformError(error);
  }
}
