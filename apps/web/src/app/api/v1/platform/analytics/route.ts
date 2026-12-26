import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSaasAnalyticsOverview } from "@/server/analytics/dashboards.service";
import { PlatformBillingError } from "@/server/platform/platform-billing.service";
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
    if (error instanceof PlatformBillingError) {
      return errorResponse(error.code, error.message, error.status);
    }
    return handleSchoolApiError(error);
  }
}
