import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  getPlatformCommissionPolicy,
  PlatformBillingError,
  updatePlatformCommissionPolicy,
} from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view billing settings.", 401);
  try { return successResponse(await getPlatformCommissionPolicy(actor)); }
  catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}

export async function PUT(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to update billing settings.", 401);
  try { return successResponse(await updatePlatformCommissionPolicy(actor, await request.json())); }
  catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
