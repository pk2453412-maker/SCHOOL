import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateTripStopProgress } from "@/server/operations/transport-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const { tripId } = await context.params;
    return successResponse({ progress: await updateTripStopProgress(tripId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
