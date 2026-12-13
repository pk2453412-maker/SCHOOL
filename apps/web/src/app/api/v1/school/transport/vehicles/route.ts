import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createTransportVehicle, listTransportVehicles } from "@/server/operations/transport.service";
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
    return successResponse({ vehicle: await createTransportVehicle(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
