import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOperationsOverview } from "@/server/operations/operations-overview.service";

export async function GET() {
  try {
    return successResponse({ cards: await getOperationsOverview() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
