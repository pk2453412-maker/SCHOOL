import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { validateSchoolMobileApp } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const report = await validateSchoolMobileApp(actor, schoolAppId);
    return successResponse(report);
  } catch (error) {
    return handleMobileAppApiError(error, "VALIDATION_CHECK_FAILED", "Failed to validate school application.");
  }
}
