import { NextResponse } from "next/server";
import { unpublishSchoolWebsite } from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    return NextResponse.json({ data: await unpublishSchoolWebsite(id, body.reason ?? "") });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
