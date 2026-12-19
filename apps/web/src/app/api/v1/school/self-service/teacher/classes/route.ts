import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherAssignedClassesOverview } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getTeacherAssignedClassesOverview(request.nextUrl.searchParams.get("classId")),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
