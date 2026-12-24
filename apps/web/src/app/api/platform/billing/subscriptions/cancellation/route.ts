import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { schedulePlatformSubscriptionCancellation, PlatformBillingError } from "@/server/platform/platform-billing.service";

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to change subscription renewal.", 401);
  try {
    return successResponse(await schedulePlatformSubscriptionCancellation(actor, await request.json().catch(() => null)));
  } catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
