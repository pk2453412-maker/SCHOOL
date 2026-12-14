import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { updateSchoolAppFeatures } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const body: unknown = await request.json();
    const features = await updateSchoolAppFeatures(actor, schoolAppId, body);
    return successResponse(features);
  } catch (error) {
    return handleMobileAppApiError(error, "FEATURE_UPDATE_FAILED", "Failed to update application features.");
  }
}

export const POST = PATCH;
