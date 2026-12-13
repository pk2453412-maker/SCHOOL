import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  createPlatformBillingPlan,
  getPlatformBillingPlans,
  PlatformBillingCatalogError,
} from "@/server/platform/platform-billing-catalog.service";

export const dynamic = "force-dynamic";

function respondError(error: unknown) {
  if (error instanceof PlatformBillingCatalogError) {
    return errorResponse(error.code, error.message, error.status);
  }
  throw error;
}

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const query = Object.fromEntries(request.nextUrl.searchParams.entries());
    return successResponse(await getPlatformBillingPlans(actor, query));
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_INPUT", "The request body must be valid JSON.", 400);
  }
  try {
    return successResponse(await createPlatformBillingPlan(actor, body), 201);
  } catch (error) {
    return respondError(error);
  }
}
