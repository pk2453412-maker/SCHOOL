import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateMaintenanceLifecycle } from "@/server/operations/transport-ops-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ recordId: string }> },
) {
  try {
    const { recordId } = await context.params;
    return successResponse({
      maintenanceRecord: await updateMaintenanceLifecycle(recordId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
