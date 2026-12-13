import { NextResponse } from "next/server";
import { scheduleWebsiteReleasePublication } from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; releaseId: string }> },
) {
  try {
    const { id, releaseId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      scheduledForIso?: string;
      timezone?: string;
    };
    return NextResponse.json(
      {
        data: await scheduleWebsiteReleasePublication(id, releaseId, {
          scheduledForIso: body.scheduledForIso ?? "",
          timezone: body.timezone ?? "Asia/Kolkata",
        }),
      },
      { status: 201 },
    );
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
