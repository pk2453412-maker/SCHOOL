import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getAuthorizedDashboardPayload } from "@/server/dashboard/dashboard.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { searchParams } = new URL(request.url);
    const payload = await getAuthorizedDashboardPayload({
      actor,
      dateRangePreset: searchParams.get("dateRange"),
      startDate: searchParams.get("startDate"),
      endDate: searchParams.get("endDate"),
    });
    return successResponse({
      dateRange: payload.dateRange,
      metrics: payload.widgets.map((w) => ({
        widgetKey: w.widgetKey,
        title: w.title,
        implementationStatus: w.implementationStatus,
        metric: w.metric,
      })),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
