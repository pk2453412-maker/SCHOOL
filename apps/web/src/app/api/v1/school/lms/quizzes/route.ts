import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listAndManageQuizzes } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const quizzes = await listAndManageQuizzes();
    return successResponse({ quizzes });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await listAndManageQuizzes(body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
