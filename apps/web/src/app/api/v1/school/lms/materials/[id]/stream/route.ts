import { NextRequest, NextResponse } from "next/server";
import { streamPrivateLmsMaterialRange } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const rangeHeader = req.headers.get("range");
    const studentId = req.nextUrl.searchParams.get("studentId") ?? undefined;
    const streamed = await streamPrivateLmsMaterialRange(id, rangeHeader, studentId);
    const body = new Uint8Array(streamed.chunk);
    return new NextResponse(body, {
      status: streamed.isPartial ? 206 : 200,
      headers: {
        "Content-Type": streamed.mimeType || "application/octet-stream",
        "Accept-Ranges": "bytes",
        "Content-Length": String(streamed.chunk.length),
        "Content-Range": `bytes ${streamed.start}-${streamed.end}/${streamed.totalBytes}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
