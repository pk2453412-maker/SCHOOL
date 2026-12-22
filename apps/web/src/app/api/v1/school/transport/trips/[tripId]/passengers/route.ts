import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { recordTransportPassengerEvent } from "@/server/operations/transport.service";
import { recordExtendedPassengerEvent } from "@/server/operations/transport-extended.service";

const extendedOnlyEventTypes = new Set([
  "NOT_TRAVELLING",
  "PICKUP_CHANGED",
  "ARRIVED_AT_SCHOOL",
  "SCHOOL_BOARDED",
  "AWAITING_HANDOVER",
  "HANDED_OVER",
  "GUARDIAN_UNAVAILABLE",
  "RETURNED_TO_SCHOOL",
]);

export async function POST(request: NextRequest, context: { params: Promise<{ tripId: string }> }) {
  try {
    const { tripId } = await context.params;
    const body = await request.json();
    const useExtended =
      body &&
      typeof body === "object" &&
      (extendedOnlyEventTypes.has(body.eventType) ||
        "recipientName" in body ||
        "verificationMethod" in body ||
        "sourceMethod" in body ||
        "handoverFileAssetId" in body);
    const event = useExtended
      ? await recordExtendedPassengerEvent(tripId, body)
      : await recordTransportPassengerEvent(tripId, body);
    return successResponse({ event }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
