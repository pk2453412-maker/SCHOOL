import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { reportTripDelayAndNotify } from "@/server/operations/transport-extended.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const { tripId } = await context.params;
    return successResponse(await reportTripDelayAndNotify(tripId, await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
