import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getQuizResultWithReleaseGuard } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const quizResult = await getQuizResultWithReleaseGuard(id);
    return successResponse({ quizResult });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
