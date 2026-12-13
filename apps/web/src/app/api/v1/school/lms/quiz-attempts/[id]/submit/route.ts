import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { submitAndGradeQuizAttempt } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const result = await submitAndGradeQuizAttempt(id);
    return successResponse({ result });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
