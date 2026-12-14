import { NextResponse, type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { openAuthenticatedAndroidArtifact } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { buildId } = await context.params;
  try {
    const artifact = await openAuthenticatedAndroidArtifact(actor, buildId);
    try {
      const bytes = await artifact.handle.readFile();
      return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
          "content-type": "application/vnd.android.package-archive",
          "content-disposition": `attachment; filename="${artifact.fileName}"`,
          "content-length": String(artifact.size),
          "x-artifact-sha256": artifact.sha256,
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      });
    } finally {
      await artifact.handle.close();
    }
  } catch (error) {
    return handleMobileAppApiError(error, "ARTIFACT_DOWNLOAD_FAILED", "Failed to download verified APK artifact.");
  }
}
