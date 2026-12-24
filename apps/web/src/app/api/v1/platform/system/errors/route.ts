import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { listPlatformApplicationErrors, updatePlatformApplicationError } from "@/server/platform/system-control.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view application incidents.", 401);
  try { return successResponse(await listPlatformApplicationErrors(actor)); }
  catch (error) { return respondPlatformError(error); }
}

export async function PATCH(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to update application incidents.", 401);
  try { return successResponse(await updatePlatformApplicationError(actor, await request.json().catch(() => null))); }
  catch (error) { return respondPlatformError(error); }
}
