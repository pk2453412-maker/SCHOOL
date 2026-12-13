import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getStudentDailyRegister } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const branchId = sp.get("branchId");
    const academicSessionId = sp.get("academicSessionId");
    const academicClassId = sp.get("academicClassId");
    const attendanceDate = sp.get("attendanceDate") ?? new Date().toISOString().slice(0, 10);

    if (!branchId || !academicSessionId || !academicClassId) {
      return errorResponse(
        "MISSING_PARAMETERS",
        "branchId, academicSessionId, and academicClassId are required to load the student attendance register.",
        400,
      );
    }

    const data = await getStudentDailyRegister({
      branchId,
      academicSessionId,
      academicClassId,
      sectionId: sp.get("sectionId"),
      attendanceDate,
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
