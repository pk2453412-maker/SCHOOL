import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createTransportTrip, listTransportTrips } from "@/server/operations/transport.service";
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
    return successResponse({ trip: await createTransportTrip(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
