import { NextResponse } from "next/server";
import { getWebsiteReleaseDetail } from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; releaseId: string }> },
) {
  try {
    const { id, releaseId } = await context.params;
    return NextResponse.json({ data: await getWebsiteReleaseDetail(id, releaseId) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
