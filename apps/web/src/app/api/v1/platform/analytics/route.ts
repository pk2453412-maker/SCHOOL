import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSaasAnalyticsOverview } from "@/server/analytics/dashboards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return errorResponse("UNAUTHENTICATED", "Platform session required.", 401);
  }
  try {
    return successResponse(await getPlatformSaasAnalyticsOverview());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
