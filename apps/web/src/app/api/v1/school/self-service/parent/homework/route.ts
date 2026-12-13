import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listVerifiedGuardianAssignments } from "@/server/lms/lms-assignments-quizzes.service";

export async function GET(request: NextRequest) {
  try {
    return successResponse({
      assignments: await listVerifiedGuardianAssignments(
        request.nextUrl.searchParams.get("studentId") ?? undefined,
      ),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
