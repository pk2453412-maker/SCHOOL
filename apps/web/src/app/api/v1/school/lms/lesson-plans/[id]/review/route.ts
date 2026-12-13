import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createOrTransitionLessonPlan } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const lessonPlan = await createOrTransitionLessonPlan(null, {
      lessonPlanId: id,
      action: body.action,
      comments: body.comments,
      requiresApproval: body.requiresApproval,
    });
    return successResponse({ lessonPlan });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
