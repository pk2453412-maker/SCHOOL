import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { createPlatformReleaseDraft, listPlatformReleaseRecords } from "@/server/platform/system-control.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view release history.", 401);
  try { return successResponse(await listPlatformReleaseRecords(actor)); }
  catch (error) { return respondPlatformError(error); }
}

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to record a release draft.", 401);
  try { return successResponse(await createPlatformReleaseDraft(actor, await request.json().catch(() => null)), 201); }
  catch (error) { return respondPlatformError(error); }
}
