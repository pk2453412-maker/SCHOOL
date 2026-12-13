import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { createOrTransitionTeacherLessonPlan } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = z
      .object({ action: z.enum(["SUBMIT", "COMPLETE", "RESCHEDULE"]) })
      .strict()
      .parse(await request.json());
    const lessonPlan = await createOrTransitionTeacherLessonPlan(null, {
      lessonPlanId: id,
      action: body.action,
    });
    return successResponse({ lessonPlan });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
