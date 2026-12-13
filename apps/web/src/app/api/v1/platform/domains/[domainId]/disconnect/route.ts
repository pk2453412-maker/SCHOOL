import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { disconnectPlatformDomain, PlatformDomainError } from "@/server/platform/platform-domain.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ domainId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("INVALID_INPUT", "The request body must be valid JSON.", 400); }
  try {
    const { domainId } = await params;
    return successResponse(await disconnectPlatformDomain(actor, domainId, body));
  } catch (error) {
    if (error instanceof PlatformDomainError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
