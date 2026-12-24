import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getSalesPartnerTargetProgress } from "@/server/marketing/sales-partner-targets.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view partner targets.", 401);
  try {
    const month = new URL(request.url).searchParams.get("month");
    return successResponse(await getSalesPartnerTargetProgress(actor, month));
  } catch (error) { return respondSalesApiError(error, "PARTNER_TARGET_PROGRESS_FAILED", "Could not load monthly target progress."); }
}
