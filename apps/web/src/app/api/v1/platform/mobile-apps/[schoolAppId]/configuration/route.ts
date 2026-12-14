import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { updateSchoolAppConfiguration } from "@/server/white-label/mobile-apps.service";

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
    const config = await updateSchoolAppConfiguration(actor, schoolAppId, body);
    return successResponse(config);
  } catch (error) {
    return handleMobileAppApiError(error, "CONFIG_UPDATE_FAILED", "Failed to update application configuration.");
  }
}
