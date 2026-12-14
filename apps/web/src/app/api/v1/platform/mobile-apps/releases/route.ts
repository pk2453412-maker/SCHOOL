import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { listPlatformReleases } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    const status = request.nextUrl.searchParams.get("status");
    const platform = request.nextUrl.searchParams.get("platform");
    const releases = await listPlatformReleases(actor, { status, platform });
    return successResponse(releases);
  } catch (error) {
    return handleMobileAppApiError(error, "RELEASES_LIST_FAILED", "Failed to load mobile releases.");
  }
}
