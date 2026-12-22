import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { reorderRouteStopsAndPublish } from "@/server/operations/transport-extended.service";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ routeId: string }> },
) {
  try {
    const { routeId } = await context.params;
    return successResponse({
      route: await reorderRouteStopsAndPublish(routeId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export const POST = PUT;
export const PATCH = PUT;
