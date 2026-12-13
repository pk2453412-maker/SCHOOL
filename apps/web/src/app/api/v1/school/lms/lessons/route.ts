import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createLesson, listLessons } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const courseId = req.nextUrl.searchParams.get("courseId") ?? undefined;
    const studentId = req.nextUrl.searchParams.get("studentId") ?? undefined;
    const lessons = await listLessons(courseId, studentId);
    return successResponse({ lessons });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await createLesson(body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
