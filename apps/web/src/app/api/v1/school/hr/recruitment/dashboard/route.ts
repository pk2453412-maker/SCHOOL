import { successResponse } from "@/server/api-response";
import { getRecruitmentDashboardOverview, syncCareerApplicationsIntoPipeline } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const overview = await getRecruitmentDashboardOverview();
    return successResponse(overview);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST() {
  try {
    const synced = await syncCareerApplicationsIntoPipeline();
    return successResponse(synced);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
