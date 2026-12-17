import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getSalesDashboardData } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const data = await getSalesDashboardData(actor);
    return successResponse(data);
  } catch (err) {
    return respondSalesApiError(err, "SALES_DASHBOARD_FAILED", "Failed to load sales dashboard.");
  }
}
