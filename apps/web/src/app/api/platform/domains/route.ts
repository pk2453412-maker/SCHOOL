import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { platformQueryInput, respondPlatformError } from "@/server/platform/platform-api";
import { getPlatformDomains } from "@/server/platform/platform-reporting.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    return successResponse(await getPlatformDomains(actor, platformQueryInput(request.nextUrl.searchParams)));
  } catch (error) {
    return respondPlatformError(error);
  }
}
