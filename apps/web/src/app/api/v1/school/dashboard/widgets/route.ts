import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getWidgetCatalogAndMetricDefinitions } from "@/server/dashboard/dashboard.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    return successResponse({ widgets: await getWidgetCatalogAndMetricDefinitions(actor) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
