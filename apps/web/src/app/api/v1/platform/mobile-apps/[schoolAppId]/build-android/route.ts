import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { triggerAndroidAppBuild } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  try {
    const rawText = await request.text();
    const rawBody = rawText.trim() ? (JSON.parse(rawText) as unknown) : undefined;
    const idempotencyHeader = request.headers.get("idempotency-key") ?? undefined;
    const input = rawBody ?? (idempotencyHeader ? { idempotencyKey: idempotencyHeader } : undefined);
    const build = await triggerAndroidAppBuild(actor, schoolAppId, input);
    return successResponse(build, 202);
  } catch (error) {
    return handleMobileAppApiError(error, "ANDROID_BUILD_QUEUE_FAILED", "Failed to queue Android build.");
  }
}
