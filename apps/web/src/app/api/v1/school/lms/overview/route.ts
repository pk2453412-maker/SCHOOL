import { successResponse } from "@/server/api-response";
import { getLmsOverviewSummary } from "@/server/lms/lms-operations.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const overview = await getLmsOverviewSummary();
    return successResponse({ overview });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
