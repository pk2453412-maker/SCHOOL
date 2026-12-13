import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getAttendanceAndLeaveReportSummary } from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await getAttendanceAndLeaveReportSummary({
      branchId: sp.get("branchId"),
      targetDate: sp.get("date") ?? undefined,
      academicSessionId: sp.get("academicSessionId"),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
