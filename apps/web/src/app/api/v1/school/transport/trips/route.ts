import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createTransportTrip, listTransportTrips } from "@/server/operations/transport.service";
import { createTransportTripExtended } from "@/server/operations/transport-extended.service";
import { listTransportTripsQuerySchema } from "@arclivo/operations/transport";

export async function GET(request: NextRequest) {
  try {
    const query = listTransportTripsQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return successResponse({ trips: await listTransportTrips(query) });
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
      ("tripCategory" in body || "instructions" in body || "schoolEventId" in body || "initialStatus" in body || "vehicleId" in body);
    return successResponse(
      { trip: useExtended ? await createTransportTripExtended(body) : await createTransportTrip(body) },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
