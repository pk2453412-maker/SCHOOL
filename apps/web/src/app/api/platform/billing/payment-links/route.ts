import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  createPlatformPaymentLink,
  getPlatformPaymentLinkDirectory,
  PlatformBillingError,
} from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view payment links.", 401);
  try { return successResponse(await getPlatformPaymentLinkDirectory(actor)); }
  catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to create payment links.", 401);
  try { return successResponse(await createPlatformPaymentLink(actor, await request.json()), 201); }
  catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
