import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateOwnEmployeeTask } from "@/server/workspace/employee-self-service.service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const { taskId } = await context.params;
    return successResponse(await updateOwnEmployeeTask(taskId, await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
