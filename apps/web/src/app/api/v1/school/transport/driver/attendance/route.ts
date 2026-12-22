import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getDriverAttendanceAndLeaveBundle,
  performDriverAttendanceAction,
} from "@/server/operations/driver-extended.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const yearMonth = request.nextUrl.searchParams.get("yearMonth") ?? undefined;
    return successResponse(await getDriverAttendanceAndLeaveBundle(yearMonth));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await performDriverAttendanceAction(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
