import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnStudentPortalQuizzes } from "@/server/lms/lms-assignments-quizzes.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listOwnStudentPortalQuizzes());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
