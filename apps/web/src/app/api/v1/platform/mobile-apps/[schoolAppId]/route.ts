import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { getSchoolMobileAppDetail, updateSchoolMobileApp } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const detail = await getSchoolMobileAppDetail(actor, schoolAppId);
    return successResponse(detail);
  } catch (error) {
    return handleMobileAppApiError(error, "MOBILE_APP_LOAD_FAILED", "Failed to load school application.");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const body: unknown = await request.json();
    const updated = await updateSchoolMobileApp(actor, schoolAppId, body);
    return successResponse(updated);
  } catch (error) {
    return handleMobileAppApiError(error, "MOBILE_APP_UPDATE_FAILED", "Failed to update school application.");
  }
}
