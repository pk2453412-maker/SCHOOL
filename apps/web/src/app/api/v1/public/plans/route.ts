import { errorResponse, successResponse } from "@/server/api-response";
import { getPublicPublishedPlans } from "@/server/marketing/public-plans.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalog = await getPublicPublishedPlans();
    return successResponse(catalog);
  } catch {
    return errorResponse("PLANS_UNAVAILABLE", "Unable to retrieve public pricing plans.", 500);
  }
}
