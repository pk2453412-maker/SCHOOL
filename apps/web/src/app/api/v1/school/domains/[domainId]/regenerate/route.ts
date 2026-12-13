import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { regenerateSchoolDomainChallenge, SchoolDomainError } from "@/server/school/school-domain.service";

export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ domainId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { domainId } = await params;
    return successResponse(await regenerateSchoolDomainChallenge(actor, domainId));
  } catch (error) {
    if (error instanceof SchoolDomainError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
