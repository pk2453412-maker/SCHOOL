import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherAcademicAnalyticsOverview } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getTeacherAcademicAnalyticsOverview(
        request.nextUrl.searchParams.get("classId"),
        request.nextUrl.searchParams.get("subjectId"),
      ),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
