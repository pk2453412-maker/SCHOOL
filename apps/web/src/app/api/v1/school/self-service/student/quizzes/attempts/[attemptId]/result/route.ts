import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getOwnStudentQuizResultWithReleaseGuard } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ attemptId: string }> },
) {
  try {
    const { attemptId } = await context.params;
    return successResponse({
      quizResult: await getOwnStudentQuizResultWithReleaseGuard(attemptId),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
