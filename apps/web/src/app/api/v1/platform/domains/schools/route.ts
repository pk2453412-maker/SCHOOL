import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformDomainSchools, PlatformDomainError } from "@/server/platform/platform-domain.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    return successResponse(await listPlatformDomainSchools(actor, search));
  } catch (error) {
    if (error instanceof PlatformDomainError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
