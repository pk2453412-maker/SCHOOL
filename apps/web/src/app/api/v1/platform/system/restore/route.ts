import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { createPlatformRestorePlan, listPlatformRestoreCenter } from "@/server/platform/system-control.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view recovery plans.", 401);
  try { return successResponse(await listPlatformRestoreCenter(actor)); }
  catch (error) { return respondPlatformError(error); }
}

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to prepare a recovery plan.", 401);
  try { return successResponse(await createPlatformRestorePlan(actor, await request.json().catch(() => null)), 201); }
  catch (error) { return respondPlatformError(error); }
}
