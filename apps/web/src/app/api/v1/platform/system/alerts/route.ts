import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { listPlatformSystemAlertRules, updatePlatformSystemAlertRule } from "@/server/platform/system-control.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view alert rules.", 401);
  try { return successResponse(await listPlatformSystemAlertRules(actor)); }
  catch (error) { return respondPlatformError(error); }
}

export async function PATCH(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to update alert rules.", 401);
  try { return successResponse(await updatePlatformSystemAlertRule(actor, await request.json().catch(() => null))); }
  catch (error) { return respondPlatformError(error); }
}
