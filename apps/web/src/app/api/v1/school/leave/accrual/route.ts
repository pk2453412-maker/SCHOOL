import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { runLeaveCycleAccrual } from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { yearCycle: number; cycleKey: string; employeeId?: string };
    const result = await runLeaveCycleAccrual(body);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
