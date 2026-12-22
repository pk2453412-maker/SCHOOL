import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateTransportVehicle } from "@/server/operations/transport.service";
import { updateTransportVehicleExtended } from "@/server/operations/transport-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ vehicleId: string }> },
) {
  try {
    const { vehicleId } = await context.params;
    const body = await request.json();
    const useExtended =
      body &&
      typeof body === "object" &&
      ("manufacturingYear" in body ||
        "ownershipType" in body ||
        "approvedStudentCapacity" in body ||
        "gpsDeviceRef" in body ||
        "purchaseDate" in body ||
        "photoFileAssetId" in body ||
        "assignedDriverEmployeeId" in body ||
        "assignedConductorEmployeeId" in body ||
        "remarks" in body ||
        ["ON_TRIP", "BREAKDOWN", "TEMPORARILY_UNAVAILABLE"].includes(body.status));
    return successResponse({
      vehicle: useExtended
        ? await updateTransportVehicleExtended(vehicleId, body)
        : await updateTransportVehicle(vehicleId, body),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
