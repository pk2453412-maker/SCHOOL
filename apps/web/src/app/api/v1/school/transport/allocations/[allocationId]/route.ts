import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { manageAllocationLifecycle } from "@/server/operations/transport-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ allocationId: string }> },
) {
  try {
    const { allocationId } = await context.params;
    return successResponse({
      allocation: await manageAllocationLifecycle(allocationId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
