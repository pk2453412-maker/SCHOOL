import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherScopedStudents } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getTeacherScopedStudents({
        q: request.nextUrl.searchParams.get("q"),
        classId: request.nextUrl.searchParams.get("classId"),
        sectionId: request.nextUrl.searchParams.get("sectionId"),
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
