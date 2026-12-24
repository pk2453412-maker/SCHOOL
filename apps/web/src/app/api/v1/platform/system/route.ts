import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { getPlatformSystemSnapshot } from "@/server/platform/system-control.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view system monitoring.", 401);
  try { return successResponse(await getPlatformSystemSnapshot(actor)); }
  catch (error) { return respondPlatformError(error); }
}
