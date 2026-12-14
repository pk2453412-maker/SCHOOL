import { type NextRequest } from "next/server";
import { z } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { getOrUpdateSchoolVersionPolicies } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  if (!z.uuid().safeParse(schoolAppId).success) {
    return errorResponse("INVALID_APPLICATION", "Invalid school application ID.", 400);
  }
  try {
    const data = await getOrUpdateSchoolVersionPolicies(actor, schoolAppId);
    return successResponse(data);
  } catch (error) {
    return handleMobileAppApiError(error, "VERSION_POLICY_LOAD_FAILED", "Failed to load version update policies.");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  if (!z.uuid().safeParse(schoolAppId).success) {
    return errorResponse("INVALID_APPLICATION", "Invalid school application ID.", 400);
  }
  try {
    const body: unknown = await request.json();
    const data = await getOrUpdateSchoolVersionPolicies(actor, schoolAppId, body);
    return successResponse(data);
  } catch (error) {
    return handleMobileAppApiError(error, "VERSION_POLICY_SAVE_FAILED", "Failed to save version update policy.");
  }
}
