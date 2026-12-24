import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { saveCompanyAnnouncement } from "@/server/platform/company-announcements.service";
import { respondPlatformError } from "@/server/platform/platform-api";

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage company announcements.", 401);
  try {
    return successResponse(await saveCompanyAnnouncement(actor, await request.json().catch(() => null)));
  } catch (error) {
    return respondPlatformError(error);
  }
}
