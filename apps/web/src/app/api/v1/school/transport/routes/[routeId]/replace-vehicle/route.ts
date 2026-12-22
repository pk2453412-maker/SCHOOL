import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { replaceTransportRouteVehicle } from "@/server/operations/transport.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ routeId: string }> },
) {
  try {
    const { routeId } = await context.params;
    return successResponse({
      route: await replaceTransportRouteVehicle(routeId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
