import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { readSchoolDraft, saveSchoolDraft } from "@/server/platform/school-onboarding.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to load your school draft.", 401);
  try { return successResponse(await readSchoolDraft(actor)); }
  catch (error) { return respondPlatformError(error); }
}

export async function PUT(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to save your school draft.", 401);
  try { return successResponse(await saveSchoolDraft(actor, await request.json().catch(() => null))); }
  catch (error) { return respondPlatformError(error); }
}
