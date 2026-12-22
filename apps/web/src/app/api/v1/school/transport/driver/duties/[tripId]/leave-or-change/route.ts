import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { requestDriverDutyOrLeaveChange } from "@/server/operations/driver-extended.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const { tripId } = await context.params;
    return successResponse(await requestDriverDutyOrLeaveChange(tripId, await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
