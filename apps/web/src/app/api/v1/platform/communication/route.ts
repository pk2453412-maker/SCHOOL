import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformCommunicationOverview } from "@/server/communication/inbox-announcements.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return errorResponse("UNAUTHENTICATED", "Platform session required.", 401);
  }
  try {
    return successResponse(await getPlatformCommunicationOverview(actor));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
