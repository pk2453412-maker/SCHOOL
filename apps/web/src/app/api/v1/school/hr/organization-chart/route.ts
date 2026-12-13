import { successResponse } from "@/server/api-response";
import { getSchoolOrganizationChart } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const chart = await getSchoolOrganizationChart();
    return successResponse(chart);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
