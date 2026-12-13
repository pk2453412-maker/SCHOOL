import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createCourse, listCourses } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const courses = await listCourses({
      academicSessionId: sp.get("academicSessionId") ?? undefined,
      status: sp.get("status") ?? undefined,
      studentId: sp.get("studentId") ?? undefined,
    });
    return successResponse({ courses });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const course = await createCourse(body);
    return successResponse({ course }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
