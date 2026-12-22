import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getPreTripChecklist,
  submitPreTripChecklist,
} from "@/server/operations/transport-extended.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const { tripId } = await context.params;
    return successResponse({ checklist: await getPreTripChecklist(tripId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const { tripId } = await context.params;
    const body = await request.json();
    return successResponse(
      { checklist: await submitPreTripChecklist({ ...(typeof body === "object" && body ? body : {}), tripId }) },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
