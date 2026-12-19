import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnStudentFeesIfPermitted } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getOwnStudentFeesIfPermitted());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
