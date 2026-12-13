import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listSchoolInsights } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listSchoolInsights(true));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
