import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listEmployeeAttendanceRegister } from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await listEmployeeAttendanceRegister({
      branchId: sp.get("branchId"),
      attendanceDate: sp.get("date") ?? undefined,
      employeeId: sp.get("employeeId"),
      page: Number(sp.get("page") ?? 0),
      pageSize: Number(sp.get("pageSize") ?? 50),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
