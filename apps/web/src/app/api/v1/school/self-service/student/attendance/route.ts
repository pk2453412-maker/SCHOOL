import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnStudentAttendance } from "@/server/workspace/self-service.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getOwnStudentAttendance());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
