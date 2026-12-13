import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { runSchoolMetricReconciliation } from "@/server/analytics/query-runtime.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await runSchoolMetricReconciliation());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
