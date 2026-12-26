import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformAutomationOverview } from "@/server/automation/workflow-runtime.service";
import { respondPlatformError } from "@/server/platform/platform-api";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return errorResponse("UNAUTHENTICATED", "Platform session required.", 401);
  }
  try {
    return successResponse(await getPlatformAutomationOverview(actor));
  } catch (error) {
    if (error instanceof PlatformReportingError) {
      return respondPlatformError(error);
    }
    return handleSchoolApiError(error);
  }
}
