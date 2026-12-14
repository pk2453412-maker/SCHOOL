import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { getOrProvisionSigningKey } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const summary = await getOrProvisionSigningKey(actor, schoolAppId);
    return successResponse(summary);
  } catch (error) {
    return handleMobileAppApiError(error, "SIGNING_LOOKUP_FAILED", "Failed to load signing key summary.");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const body: unknown = await request.json();
    const summary = await getOrProvisionSigningKey(actor, schoolAppId, body);
    return successResponse(summary);
  } catch (error) {
    return handleMobileAppApiError(error, "SIGNING_PROVISION_FAILED", "Failed to provision or rotate signing key.");
  }
}
