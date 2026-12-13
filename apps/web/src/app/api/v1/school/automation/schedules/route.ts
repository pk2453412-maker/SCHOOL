import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  listSchedules,
  updateSchedulePolicy,
} from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listSchedules());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as { scheduleId: string; [k: string]: unknown };
    return successResponse(await updateSchedulePolicy(body.scheduleId, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
