import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { updateTeacherLessonPlanDraft } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const lessonPlan = await updateTeacherLessonPlanDraft(id, body);
    return successResponse({ lessonPlan });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
