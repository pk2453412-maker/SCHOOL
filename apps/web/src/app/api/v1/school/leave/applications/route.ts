import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listLeaveApplications, submitLeaveApplication } from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const applicantKind =
      sp.get("applicantKind") === "STUDENT" ? "STUDENT" : sp.get("applicantKind") === "EMPLOYEE" ? "EMPLOYEE" : undefined;
    const items = await listLeaveApplications({
      branchId: sp.get("branchId"),
      status: sp.get("status"),
      applicantKind,
    });
    return successResponse({ items });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await submitLeaveApplication(body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
