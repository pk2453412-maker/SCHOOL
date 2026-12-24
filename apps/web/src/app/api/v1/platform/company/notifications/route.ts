import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { platformQueryInput, respondPlatformError } from "@/server/platform/platform-api";
import { listCompanyNotices, readCompanyNotices } from "@/server/platform/company-notifications.service";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view company notifications.", 401);
  try {
    return successResponse(await listCompanyNotices(actor, platformQueryInput(new URL(request.url).searchParams)));
  } catch (error) {
    return respondPlatformError(error);
  }
}

export async function PATCH(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to update notifications.", 401);
  try {
    return successResponse(await readCompanyNotices(actor, await request.json().catch(() => null)));
  } catch (error) {
    return respondPlatformError(error);
  }
}
