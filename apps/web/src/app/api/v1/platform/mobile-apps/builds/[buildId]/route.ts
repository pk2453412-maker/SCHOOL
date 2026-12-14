import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { getAndroidBuildDetail } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { buildId } = await context.params;
  try {
    const detail = await getAndroidBuildDetail(actor, buildId);
    return successResponse(detail);
  } catch (error) {
    return handleMobileAppApiError(error, "BUILD_DETAIL_FAILED", "Failed to load build detail.");
  }
}
