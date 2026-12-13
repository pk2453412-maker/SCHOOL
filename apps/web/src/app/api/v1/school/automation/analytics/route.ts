import { successResponse } from "@/server/api-response";
import { getAutomationAnalyticsSummary } from "@/server/automation/workflow-runtime.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getAutomationAnalyticsSummary());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
