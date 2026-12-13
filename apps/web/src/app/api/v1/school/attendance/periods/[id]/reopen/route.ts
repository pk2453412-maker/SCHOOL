import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { reopenAttendanceLockPeriod } from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as { reason: string };
    const lockPeriod = await reopenAttendanceLockPeriod(id, body);
    return successResponse({ lockPeriod });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
