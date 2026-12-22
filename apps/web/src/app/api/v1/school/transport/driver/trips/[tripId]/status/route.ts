import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateAssignedDriverTripStatus } from "@/server/operations/transport.service";

export async function PATCH(request: NextRequest, context: { params: Promise<{ tripId: string }> }) {
  try {
    const { tripId } = await context.params;
    return successResponse({ trip: await updateAssignedDriverTripStatus(tripId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
