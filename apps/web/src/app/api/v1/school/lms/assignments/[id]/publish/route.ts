import { successResponse } from "@/server/api-response";
import { publishHomeworkAssignment } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const assignment = await publishHomeworkAssignment(id);
    return successResponse({ assignment });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
