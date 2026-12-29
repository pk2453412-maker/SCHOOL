import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { orderSchoolStorage, SchoolBillingError } from "@/server/school/school-billing.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_INPUT", "The request body must be valid JSON.", 400);
  }
  try {
    return successResponse(await orderSchoolStorage(actor, body));
  } catch (error) {
    if (error instanceof SchoolBillingError)
      return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
