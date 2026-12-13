import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listReportExportsAndSchedules } from "@/server/analytics/reports.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listReportExportsAndSchedules();
    return successResponse({ exports: data.exports, executions: data.executions });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
