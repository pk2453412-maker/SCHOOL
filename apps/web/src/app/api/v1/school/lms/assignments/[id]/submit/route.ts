import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { submitStudentAssignment } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const submission = await submitStudentAssignment(id, body);
    return successResponse({ submission });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
