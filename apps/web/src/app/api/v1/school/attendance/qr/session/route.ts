import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { issueQrAttendanceSession } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = await issueQrAttendanceSession(body);
    return successResponse({ session }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
