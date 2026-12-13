import { NextResponse } from "next/server";
import { decideReleaseApproval } from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; releaseId: string }> },
) {
  try {
    const { id, releaseId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      decision?: "APPROVED" | "CHANGES_REQUESTED";
      comment?: string;
    };
    return NextResponse.json({
      data: await decideReleaseApproval(id, releaseId, {
        decision: body.decision ?? "APPROVED",
        comment: body.comment,
      }),
    });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
