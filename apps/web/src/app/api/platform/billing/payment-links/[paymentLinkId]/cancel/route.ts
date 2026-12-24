import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { cancelPlatformPaymentLink, PlatformBillingError } from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ paymentLinkId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to cancel payment links.", 401);
  try { return successResponse(await cancelPlatformPaymentLink(actor, (await params).paymentLinkId)); }
  catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
