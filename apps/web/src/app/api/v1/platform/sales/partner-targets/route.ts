import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { listSalesPartnerTargets, saveSalesPartnerTarget } from "@/server/marketing/sales-partner-targets.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage partner targets.", 401);
  try {
    const month = new URL(request.url).searchParams.get("month");
    return successResponse(await listSalesPartnerTargets(actor, month));
  } catch (error) { return respondSalesApiError(error, "PARTNER_TARGETS_FAILED", "Could not load partner targets."); }
}

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to assign partner targets.", 401);
  try { return successResponse(await saveSalesPartnerTarget(actor, await request.json().catch(() => null))); }
  catch (error) { return respondSalesApiError(error, "PARTNER_TARGET_SAVE_FAILED", "Could not save the partner target."); }
}
