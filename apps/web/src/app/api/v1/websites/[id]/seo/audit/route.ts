import { NextResponse } from "next/server";
import { runAndSaveWebsiteSeoAudit } from "@/server/publishing/seo.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await runAndSaveWebsiteSeoAudit(id) }, { status: 201 });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
