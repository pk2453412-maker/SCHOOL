import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { listMobileAppSchools } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    const schools = await listMobileAppSchools(actor);
    return successResponse(schools);
  } catch (error) {
    return handleMobileAppApiError(error, "SCHOOL_LIST_FAILED", "Failed to load eligible schools.");
  }
}
