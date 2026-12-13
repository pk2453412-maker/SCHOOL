import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnStudentAssignments } from "@/server/lms/lms-assignments-quizzes.service";

export async function GET() {
  try {
    return successResponse({ assignments: await listOwnStudentAssignments() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
