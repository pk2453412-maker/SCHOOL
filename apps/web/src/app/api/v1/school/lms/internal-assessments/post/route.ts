import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { postAssignmentGradeToExamComponent } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await postAssignmentGradeToExamComponent(body);
    return successResponse({ result });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
