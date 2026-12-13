import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { markStudentPeriodAttendanceBatch } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await markStudentPeriodAttendanceBatch(body);
    return successResponse(result, 200);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
