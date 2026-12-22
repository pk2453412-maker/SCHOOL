import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { reviewTransportRequest } from "@/server/operations/transport-ops-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> },
) {
  try {
    const { requestId } = await context.params;
    return successResponse({
      request: await reviewTransportRequest(requestId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
