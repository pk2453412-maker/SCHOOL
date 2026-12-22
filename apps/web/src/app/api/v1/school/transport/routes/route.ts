import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createTransportRoute, listTransportRoutes } from "@/server/operations/transport.service";
import { createTransportRouteExtended } from "@/server/operations/transport-extended.service";
import { listTransportRoutesQuerySchema } from "@arclivo/operations/transport";

export async function GET(request: NextRequest) {
  try {
    const query = listTransportRoutesQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return successResponse({ routes: await listTransportRoutes(query) });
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
      ("routeType" in body ||
        "startLocation" in body ||
        "destinationLocation" in body ||
        "duplicateFromRouteId" in body ||
        "publishStatus" in body ||
        "feeCategoryCode" in body);
    return successResponse(
      { route: useExtended ? await createTransportRouteExtended(body) : await createTransportRoute(body) },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
