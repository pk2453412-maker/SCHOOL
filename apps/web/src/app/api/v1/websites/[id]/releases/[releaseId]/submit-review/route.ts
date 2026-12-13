import { NextResponse } from "next/server";
import { submitReleaseForPublicationApproval } from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string; releaseId: string }> },
) {
  try {
    const { id, releaseId } = await context.params;
    return NextResponse.json({ data: await submitReleaseForPublicationApproval(id, releaseId) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
