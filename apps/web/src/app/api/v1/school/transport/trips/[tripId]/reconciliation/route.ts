import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  completeTripWithReconciliation,
  getTripReconciliationDetails,
} from "@/server/operations/transport-extended.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const { tripId } = await context.params;
    return successResponse(await getTripReconciliationDetails(tripId));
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
    return successResponse(await completeTripWithReconciliation(tripId, await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
