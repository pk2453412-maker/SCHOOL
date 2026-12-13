import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listSubmissionsForAssignment } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const assignmentId = req.nextUrl.searchParams.get("assignmentId") ?? undefined;
    const submissions = await listSubmissionsForAssignment(assignmentId);
    return successResponse({ submissions });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
