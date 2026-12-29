import { NextRequest } from "next/server";
import { transitionStudentAttendanceSessionSchema } from "@arclivo/attendance/schemas";
import { successResponse } from "@/server/api-response";
import { transitionStudentAttendanceSession } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = transitionStudentAttendanceSessionSchema.parse(await req.json());
    const result = await transitionStudentAttendanceSession(body);
    return successResponse(result, 200);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
