import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { searchCompany } from "@/server/platform/company-search.service";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to search the company workspace.", 401);
  try {
    return successResponse(await searchCompany(actor, new URL(request.url).searchParams.get("q")));
  } catch (error) {
    return respondPlatformError(error);
  }
}
