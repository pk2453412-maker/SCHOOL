import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherUnifiedTaskCenter } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getTeacherUnifiedTaskCenter());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
