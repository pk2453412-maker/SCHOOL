import { z } from "zod";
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
    const parsed = z.object({
      status: z.enum(["", "DRAFT","BUILD_REQUIRED","VALIDATING","PENDING_APPROVAL","APPROVED","SCHEDULED","PUBLISHED","SUPERSEDED","WITHDRAWN","FAILED"]).optional(),
      platform: z.enum(["","ANDROID","IPHONE_PWA"]).optional(),
      page: z.coerce.number().int().min(1).max(100000).optional(),
    }).safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return errorResponse("INVALID_INPUT","Check the release filters and page.",400);
    const releases = await listPlatformReleases(actor, parsed.data);
    if (!parsed.data.page) return successResponse(releases);
    const response = successResponse(releases.slice(0,25));
    response.headers.set("X-Has-More", String(releases.length > 25));
    return response;
  } catch (error) {
    return handleMobileAppApiError(error, "RELEASES_LIST_FAILED", "Failed to load mobile releases.");
  }
}
