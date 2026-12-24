import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformDomainError, regeneratePlatformDomainChallenge } from "@/server/platform/platform-domain.service";

export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ domainId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { domainId } = await params;
    return successResponse(await regeneratePlatformDomainChallenge(actor, domainId));
  } catch (error) {
    if (error instanceof PlatformDomainError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
