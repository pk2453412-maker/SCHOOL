import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getSalesAnalyticsReport } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const analytics = await getSalesAnalyticsReport(actor, {
      ...(sp.get("preset") ? { preset: sp.get("preset") } : {}),
      ...(sp.get("dateFrom") ? { dateFrom: sp.get("dateFrom") } : {}),
      ...(sp.get("dateTo") ? { dateTo: sp.get("dateTo") } : {}),
      ...(sp.get("leadSource") ? { leadSource: sp.get("leadSource") } : {}),
      ...(sp.get("status") ? { status: sp.get("status") } : {}),
    });
    return successResponse(analytics);
  } catch (err) {
    return respondSalesApiError(err, "SALES_ANALYTICS_FAILED", "Failed to load sales analytics.");
  }
}
