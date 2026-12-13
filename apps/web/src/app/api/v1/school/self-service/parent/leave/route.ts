import { successResponse } from "@/server/api-response";
import { submitVerifiedGuardianStudentLeaveApplication } from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianStudentLeaveOverview } from "@/server/workspace/self-service.service";

export async function GET() {
  try {
    return successResponse(await getVerifiedGuardianStudentLeaveOverview());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    return successResponse(
      await submitVerifiedGuardianStudentLeaveApplication(await request.json()),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
