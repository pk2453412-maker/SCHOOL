import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { recordVerifiedVehicleLocation } from "@/server/operations/transport.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse(
      { event: await recordVerifiedVehicleLocation(await request.json()) },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
