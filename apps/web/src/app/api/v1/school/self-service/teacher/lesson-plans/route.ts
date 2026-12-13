import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createOrTransitionTeacherLessonPlan,
  listTeacherLessonPlanAssignments,
  listTeacherLessonPlans,
} from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const [lessonPlans, assignments] = await Promise.all([
      listTeacherLessonPlans(),
      listTeacherLessonPlanAssignments(),
    ]);
    return successResponse({ lessonPlans, assignments });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const lessonPlan = await createOrTransitionTeacherLessonPlan(body);
    return successResponse({ lessonPlan }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
