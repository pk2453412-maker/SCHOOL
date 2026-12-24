import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { updateCompanySettings } from "@/server/platform/company-settings.service";

export async function PATCH(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to update company settings.", 401);
  try {
    return successResponse(await updateCompanySettings(actor, await request.json().catch(() => null)));
  } catch (error) {
    return respondPlatformError(error);
  }
}
