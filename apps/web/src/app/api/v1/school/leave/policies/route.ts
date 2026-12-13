import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createLeavePolicy, listLeavePolicies } from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const policies = await listLeavePolicies();
    return successResponse({ policies });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const policy = await createLeavePolicy(body);
    return successResponse({ policy }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
