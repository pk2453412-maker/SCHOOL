import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createTransportVehicle, listTransportVehicles } from "@/server/operations/transport.service";
import { createTransportVehicleExtended } from "@/server/operations/transport-extended.service";
import { listTransportVehiclesQuerySchema } from "@arclivo/operations/transport";

export async function GET(request: NextRequest) {
  try {
    const query = listTransportVehiclesQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return successResponse({ vehicles: await listTransportVehicles(query) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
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
        body.vehicleType === "CONTRACT_VEHICLE" ||
        body.vehicleType === "OTHER" ||
        ["ON_TRIP", "BREAKDOWN", "TEMPORARILY_UNAVAILABLE"].includes(body.status));
    const vehicle = useExtended
      ? await createTransportVehicleExtended(body)
      : await createTransportVehicle(body);
    return successResponse({ vehicle }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
