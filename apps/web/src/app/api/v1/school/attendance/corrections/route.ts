import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createAttendanceCorrectionRequest,
  listAttendanceCorrectionRequests,
} from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const items = await listAttendanceCorrectionRequests({
      branchId: sp.get("branchId"),
      status: sp.get("status"),
    });
    return successResponse({ items });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const request = await createAttendanceCorrectionRequest(body);
    return successResponse({ request }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
