import { NextRequest, NextResponse } from "next/server";
import { streamAuthorizedLmsFileAsset } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileAssetId: string }> },
) {
  try {
    const { fileAssetId } = await context.params;
    const rangeHeader = req.headers.get("range");
    const streamed = await streamAuthorizedLmsFileAsset(fileAssetId, rangeHeader);
    const body = new Uint8Array(streamed.chunk);
    const safeName = streamed.originalFilename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const disposition = req.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline";
    return new NextResponse(body, {
      status: streamed.isPartial ? 206 : 200,
      headers: {
        "Content-Type": streamed.mimeType || "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${safeName}"`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(streamed.chunk.length),
        ...(streamed.isPartial
          ? { "Content-Range": `bytes ${streamed.start}-${streamed.end}/${streamed.totalBytes}` }
          : {}),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
