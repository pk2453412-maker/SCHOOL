import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listPermittedAnalyticsDatasets } from "@/server/analytics/query-runtime.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listPermittedAnalyticsDatasets());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
