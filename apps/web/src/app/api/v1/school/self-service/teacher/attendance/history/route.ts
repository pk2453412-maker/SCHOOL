import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherAttendanceHistory } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getTeacherAttendanceHistory({
        academicClassId: request.nextUrl.searchParams.get("classId"),
        sectionId: request.nextUrl.searchParams.get("sectionId"),
        fromDate: request.nextUrl.searchParams.get("from"),
        toDate: request.nextUrl.searchParams.get("to"),
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
