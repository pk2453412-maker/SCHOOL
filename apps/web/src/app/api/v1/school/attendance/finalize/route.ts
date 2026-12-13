import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { finalizeMonthlyEmployeeAttendance } from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await finalizeMonthlyEmployeeAttendance(body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
