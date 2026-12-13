import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createAssignmentOrHomework, listAssignments } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const homework = await listAssignments({ assignmentType: "HOMEWORK", isDailyHomework: true });
    return successResponse({ homework });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const created = await createAssignmentOrHomework({ ...body, assignmentType: "HOMEWORK" });
    return successResponse({ homework: created }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
