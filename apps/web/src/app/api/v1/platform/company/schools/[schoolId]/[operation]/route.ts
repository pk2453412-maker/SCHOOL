import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { respondPlatformError } from "@/server/platform/platform-api";
import { updateSchoolLifecycle } from "@/server/platform/school-control-operations.service";

export async function POST(request: Request, { params }: { params: Promise<{ schoolId: string; operation: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to change school status.", 401);
  const { schoolId, operation } = await params;
  const body = await request.json().catch(() => null);
  try {
    return successResponse(await updateSchoolLifecycle(actor, schoolId, { ...body, operation }));
  } catch (error) {
    return respondPlatformError(error);
  }
}
