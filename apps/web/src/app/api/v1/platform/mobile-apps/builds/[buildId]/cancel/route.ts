import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { cancelAndroidBuild } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { buildId } = await context.params;
  try {
    const updated = await cancelAndroidBuild(actor, buildId);
    return successResponse(updated);
  } catch (error) {
    return handleMobileAppApiError(error, "BUILD_CANCEL_FAILED", "Failed to cancel Android build.");
  }
}
