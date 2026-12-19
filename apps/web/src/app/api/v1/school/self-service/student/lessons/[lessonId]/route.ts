import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnStudentLessonDetail } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ lessonId: string }> },
) {
  try {
    const { lessonId } = await context.params;
    return successResponse({ lesson: await getOwnStudentLessonDetail(lessonId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
