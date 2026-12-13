import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { connectSchoolDomain, getSchoolDomains, SchoolDomainError } from "@/server/school/school-domain.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    return successResponse(await getSchoolDomains(actor));
  } catch (error) {
    if (error instanceof SchoolDomainError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try { body = await request.json(); }
  catch { return errorResponse("INVALID_INPUT", "The request body must be valid JSON.", 400); }
  try {
    return successResponse(await connectSchoolDomain(actor, body), 201);
  } catch (error) {
    if (error instanceof SchoolDomainError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
