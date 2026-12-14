import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { retryAndroidBuild } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { buildId } = await context.params;
  try {
    const job = await retryAndroidBuild(actor, buildId);
    return successResponse(job, 202);
  } catch (error) {
    return handleMobileAppApiError(error, "BUILD_RETRY_FAILED", "Failed to retry Android build.");
  }
}
