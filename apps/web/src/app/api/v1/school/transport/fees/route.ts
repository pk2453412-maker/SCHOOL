import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTransportFeesReadOnlyOverview } from "@/server/operations/transport-ops-extended.service";

export async function GET() {
  try {
    return successResponse({ fees: await getTransportFeesReadOnlyOverview() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
