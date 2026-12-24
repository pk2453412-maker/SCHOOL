import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { createPlatformBackupSchedule, listPlatformBackupCenter } from "@/server/platform/system-control.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view backup operations.", 401);
  try { return successResponse(await listPlatformBackupCenter(actor)); }
  catch (error) { return respondPlatformError(error); }
}

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to create a backup schedule.", 401);
  try { return successResponse(await createPlatformBackupSchedule(actor, await request.json().catch(() => null)), 201); }
  catch (error) { return respondPlatformError(error); }
}
