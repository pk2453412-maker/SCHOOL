import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  gradeAndReleaseQuizAttempts,
  listQuizAttemptsSummary,
} from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const summary = await listQuizAttemptsSummary(id);
    return successResponse(summary);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const result = await gradeAndReleaseQuizAttempts(id, body);
    return successResponse({ result });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
