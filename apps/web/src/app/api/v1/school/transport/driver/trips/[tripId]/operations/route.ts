
import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getDriverTripOperations, recordDriverTripOperation } from "@/server/operations/driver-workflow.service";

type Context = { params: Promise<{ tripId: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  try {
    const { tripId } = await params;
    const response = successResponse(await getDriverTripOperations(tripId, request.nextUrl.searchParams.get("view") === "manager"));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const { tripId } = await params;
    return successResponse(await recordDriverTripOperation(tripId, await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
