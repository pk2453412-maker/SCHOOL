import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createAttendancePolicy, listAttendancePolicies } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const audience = sp.get("audience") === "EMPLOYEE" ? "EMPLOYEE" : sp.get("audience") === "STUDENT" ? "STUDENT" : undefined;
    const policies = await listAttendancePolicies({ audience, branchId: sp.get("branchId") });
    return successResponse({ policies });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const policy = await createAttendancePolicy(body);
    return successResponse({ policy }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
