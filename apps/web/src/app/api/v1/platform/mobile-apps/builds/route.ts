import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { listBuildQueueAndLogs } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    const data = await listBuildQueueAndLogs(actor);
    return successResponse(data);
  } catch (error) {
    return handleMobileAppApiError(error, "BUILD_QUEUE_LOAD_FAILED", "Failed to load build queue and logs.");
  }
}
