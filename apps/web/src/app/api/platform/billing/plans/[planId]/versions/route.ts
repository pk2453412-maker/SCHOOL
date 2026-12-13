import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  createPlatformBillingPlanVersion,
  PlatformBillingCatalogError,
} from "@/server/platform/platform-billing-catalog.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ planId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_INPUT", "The request body must be valid JSON.", 400);
  }
  try {
    const { planId } = await params;
    return successResponse(await createPlatformBillingPlanVersion(actor, planId, body), 201);
  } catch (error) {
    if (error instanceof PlatformBillingCatalogError) {
      return errorResponse(error.code, error.message, error.status);
    }
    throw error;
  }
}
