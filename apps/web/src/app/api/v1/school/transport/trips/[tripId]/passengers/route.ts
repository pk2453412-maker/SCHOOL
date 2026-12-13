import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { recordTransportPassengerEvent } from "@/server/operations/transport.service";

export async function POST(request: NextRequest, context: { params: Promise<{ tripId: string }> }) {
  try {
    const { tripId } = await context.params;
    return successResponse({ event: await recordTransportPassengerEvent(tripId, await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
