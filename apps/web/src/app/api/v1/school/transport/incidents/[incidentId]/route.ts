import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateIncidentReport } from "@/server/operations/transport-ops-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ incidentId: string }> },
) {
  try {
    const { incidentId } = await context.params;
    return successResponse({ incident: await updateIncidentReport(incidentId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
