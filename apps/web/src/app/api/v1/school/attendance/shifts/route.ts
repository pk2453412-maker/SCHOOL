import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  assignEmployeeShift,
  createEmployeeWorkShift,
  listEmployeeWorkShifts,
} from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const shifts = await listEmployeeWorkShifts(req.nextUrl.searchParams.get("branchId"));
    return successResponse({ shifts });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { mode?: string };
    if (body?.mode === "ASSIGN") {
      const { mode: _ignored, ...payload } = body;
      const assignment = await assignEmployeeShift(payload);
      return successResponse({ assignment }, 201);
    }
    const shift = await createEmployeeWorkShift(body);
    return successResponse({ shift }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
