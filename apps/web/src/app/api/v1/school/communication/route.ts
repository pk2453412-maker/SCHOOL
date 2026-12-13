import { successResponse } from "@/server/api-response";
import { getCommunicationDashboardMetrics } from "@/server/communication/campaigns-dispatch.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getCommunicationDashboardMetrics());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
