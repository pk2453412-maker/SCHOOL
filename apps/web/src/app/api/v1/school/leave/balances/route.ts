import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { adjustLeaveBalance, listLeaveBalances } from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const yearRaw = sp.get("yearCycle");
    const items = await listLeaveBalances({
      employeeId: sp.get("employeeId") ?? undefined,
      yearCycle: yearRaw ? Number(yearRaw) : undefined,
    });
    return successResponse({ items });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await adjustLeaveBalance(body);
    return successResponse(result, result.deduplicated ? 200 : 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
