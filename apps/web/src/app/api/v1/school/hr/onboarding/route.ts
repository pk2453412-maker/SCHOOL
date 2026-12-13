import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { listActiveOnboardings, updateOnboardingTaskItem } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listActiveOnboardings();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const taskId = new URL(request.url).searchParams.get("taskId");
    if (!taskId) {
      return errorResponse("INVALID_QUERY", "taskId query parameter is required.", 400);
    }
    const body = await request.json();
    const updated = await updateOnboardingTaskItem(taskId, body);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
