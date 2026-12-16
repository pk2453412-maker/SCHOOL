import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { respondPlatformError } from "@/server/platform/platform-api";
import {
  applyIncludedPlatformSchoolFeatures,
  PlatformSchoolProvisioningError,
} from "@/server/platform/school-provisioning.service";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ schoolId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { schoolId } = await context.params;
    return successResponse(await applyIncludedPlatformSchoolFeatures(actor, schoolId));
  } catch (error) {
    if (error instanceof PlatformSchoolProvisioningError) {
      const code = error.status === 403
        ? "FORBIDDEN"
        : error.status === 404
          ? "NOT_FOUND"
          : error.status === 409
            ? "CONFLICT"
            : "INVALID_INPUT";
      return errorResponse(code, error.message, error.status);
    }
    return respondPlatformError(error);
  }
}
