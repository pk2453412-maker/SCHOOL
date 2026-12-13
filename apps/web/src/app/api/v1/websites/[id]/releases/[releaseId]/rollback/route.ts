import { NextResponse } from "next/server";
import { rollbackWebsiteToHistoricalRelease } from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; releaseId: string }> },
) {
  try {
    const { id, releaseId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    return NextResponse.json({
      data: await rollbackWebsiteToHistoricalRelease(id, releaseId, body.reason ?? ""),
    });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
