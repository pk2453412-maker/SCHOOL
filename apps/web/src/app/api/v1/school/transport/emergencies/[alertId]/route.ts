import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateEmergencyAlert } from "@/server/operations/transport-ops-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ alertId: string }> },
) {
  try {
    const { alertId } = await context.params;
    return successResponse({ alert: await updateEmergencyAlert(alertId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
