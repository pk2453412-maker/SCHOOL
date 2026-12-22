import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateTransportVehicle } from "@/server/operations/transport.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ vehicleId: string }> },
) {
  try {
    const { vehicleId } = await context.params;
    return successResponse({
      vehicle: await updateTransportVehicle(vehicleId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
