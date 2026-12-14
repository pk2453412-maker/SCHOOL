import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { getSalesPipelineAnalytics, SalesCrmError } from "@/server/marketing/sales-crm.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const analytics = await getSalesPipelineAnalytics(actor);
    return successResponse(analytics);
  } catch (err) {
    if (err instanceof SalesCrmError) return errorResponse(err.code, err.message, err.status);
    return errorResponse("SALES_ANALYTICS_FAILED", "Failed to load sales analytics.", 500);
  }
}
