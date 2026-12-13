import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnEmployeeTasks } from "@/server/workspace/employee-self-service.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listOwnEmployeeTasks());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
