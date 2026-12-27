import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnStudentAssignments } from "@/server/lms/lms-assignments-quizzes.service";

export async function GET(request: Request) {
  try {
    const includeOwnResponse = new URL(request.url).searchParams.get("includeResponse") === "1";
    return successResponse({ assignments: await listOwnStudentAssignments(includeOwnResponse) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
