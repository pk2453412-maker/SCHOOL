import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherAttendanceHistory } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawPage = sp.get("page");
    const rawPageSize = sp.get("pageSize");
    return successResponse(
      await getTeacherAttendanceHistory({
        academicClassId: sp.get("classId"),
        sectionId: sp.get("sectionId"),
        academicSessionId: sp.get("academicSessionId"),
        branchId: sp.get("branchId"),
        submissionState: sp.get("status"),
        fromDate: sp.get("from"),
        toDate: sp.get("to"),
        page: rawPage ? Number(rawPage) : undefined,
        pageSize: rawPageSize ? Number(rawPageSize) : undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
