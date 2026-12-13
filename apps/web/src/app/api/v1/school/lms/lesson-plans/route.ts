import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createOrTransitionLessonPlan, listLessonPlans } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const lessonPlans = await listLessonPlans();
    return successResponse({ lessonPlans });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const lessonPlan = await createOrTransitionLessonPlan(body);
    return successResponse({ lessonPlan }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
