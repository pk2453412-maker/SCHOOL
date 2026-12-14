import { type NextRequest } from "next/server";
import { z } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { getPlatformReleaseDetail } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ releaseId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { releaseId } = await context.params;
  if (!z.uuid().safeParse(releaseId).success) {
    return errorResponse("INVALID_RELEASE", "Invalid release ID.", 400);
  }
  try {
    const detail = await getPlatformReleaseDetail(actor, releaseId);
    return successResponse(detail);
  } catch (error) {
    return handleMobileAppApiError(error, "RELEASE_DETAIL_FAILED", "Failed to load release details.");
  }
}
