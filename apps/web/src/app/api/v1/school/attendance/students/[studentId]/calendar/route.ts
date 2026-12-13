import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getStudentAttendanceProfileSummary } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ studentId: string }> },
) {
  try {
    const { studentId } = await context.params;
    const sp = req.nextUrl.searchParams;
    const data = await getStudentAttendanceProfileSummary(studentId, {
      yearMonth: sp.get("yearMonth") ?? undefined,
      academicSessionId: sp.get("academicSessionId"),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
