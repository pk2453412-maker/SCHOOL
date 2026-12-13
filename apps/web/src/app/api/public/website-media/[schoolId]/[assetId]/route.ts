import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { loadPublicWebsiteMediaBytes } from "@/server/school/website-media.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ schoolId: string; assetId: string }> },
) {
  const { schoolId, assetId } = await context.params;
  const media = await loadPublicWebsiteMediaBytes(schoolId, assetId);
  if (!media) {
    return new NextResponse("Not found", {
      status: 404,
      headers: {
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  }

  const headers: Record<string, string> = {
    "Content-Type": media.mimeType,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
  };

  if (media.mimeType === "application/pdf") {
    headers["Content-Disposition"] = `attachment; filename="${media.filename.replaceAll("\"", "_")}"`;
  }

  return new NextResponse(new Uint8Array(media.bytes), {
    status: 200,
    headers,
  });
}
