import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  getStudentPeriodRegister,
  markStudentPeriodAttendanceBatch,
} from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const branchId = sp.get("branchId");
    const academicSessionId = sp.get("academicSessionId");
    const academicClassId = sp.get("academicClassId");
    const timetableEntryId = sp.get("timetableEntryId");
    const attendanceDate = sp.get("attendanceDate") ?? new Date().toISOString().slice(0, 10);

    if (!branchId || !academicSessionId || !academicClassId || !timetableEntryId) {
      return errorResponse(
        "MISSING_PARAMETERS",
        "branchId, academicSessionId, academicClassId, and timetableEntryId are required.",
        400,
      );
    }

    const data = await getStudentPeriodRegister({
      branchId,
      academicSessionId,
      academicClassId,
      sectionId: sp.get("sectionId"),
      timetableEntryId,
      attendanceDate,
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await markStudentPeriodAttendanceBatch(body);
    return successResponse(result, 200);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
