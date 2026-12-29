import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnStudentAttendanceWorkspace } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ws = await getOwnStudentAttendanceWorkspace({
      yearMonth: request.nextUrl.searchParams.get("yearMonth"),
      academicSessionId: request.nextUrl.searchParams.get("academicSessionId"),
    });
    return successResponse({
      ...ws,
      recordedDays: ws.overall.recordedDays,
      unmarkedDays: ws.overall.unmarkedDays,
      counts: {
        PRESENT: ws.overall.presentDays,
        ABSENT: ws.overall.absentDays,
        APPROVED_LEAVE: ws.overall.leaveDays,
        EXCUSED_ABSENCE: ws.overall.excusedDays,
        EXCUSED_LEAVE: ws.overall.leaveDays, // compatibility for older clients
        LATE: ws.overall.lateDays,
        HALF_DAY: ws.overall.halfDays,
        NOT_MARKED: ws.overall.unmarkedDays,
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
