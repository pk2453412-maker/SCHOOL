import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { getPlatformDistributionSettings } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    const settings = await getPlatformDistributionSettings(actor);
    return successResponse(settings);
  } catch (error) {
    return handleMobileAppApiError(error, "DISTRIBUTION_SETTINGS_FAILED", "Failed to load distribution settings.");
  }
}
