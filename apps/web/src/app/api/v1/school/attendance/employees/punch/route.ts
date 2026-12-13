import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { recordEmployeePunch } from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await recordEmployeePunch(body);
    return successResponse(result, result.deduplicated ? 200 : 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
