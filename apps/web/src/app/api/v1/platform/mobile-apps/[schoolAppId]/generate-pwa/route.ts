import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { generateSchoolPwaPackage } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const result = await generateSchoolPwaPackage(actor, schoolAppId);
    return successResponse(result);
  } catch (error) {
    return handleMobileAppApiError(error, "PWA_GENERATION_FAILED", "Failed to generate iPhone PWA package.");
  }
}
