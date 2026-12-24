import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { respondPlatformError } from "@/server/platform/platform-api";
import { addCompanySchoolBranch } from "@/server/platform/company-school-management.service";

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to create a branch.", 401);
  try {
    return successResponse(await addCompanySchoolBranch(actor, await request.json().catch(() => null)), 201);
  } catch (error) {
    return respondPlatformError(error);
  }
}
