import { NextResponse, type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { loadAuthenticatedBrandAsset } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string; assetKind: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId, assetKind } = await context.params;
  try {
    const asset = await loadAuthenticatedBrandAsset(actor, schoolAppId, assetKind);
    if (!asset) return errorResponse("NOT_FOUND", "Asset not found.", 404);
    return new NextResponse(new Uint8Array(asset.bytes), {
      status: 200,
      headers: {
        "content-type": asset.mimeType,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    return handleMobileAppApiError(error, "ASSET_LOAD_FAILED", "Failed to load brand asset.");
  }
}
