import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { getGlobalMobileAppsSettings } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    const settings = await getGlobalMobileAppsSettings(actor);
    return successResponse(settings);
  } catch (error) {
    return handleMobileAppApiError(error, "SETTINGS_LOAD_FAILED", "Failed to load mobile build infrastructure settings.");
  }
}
