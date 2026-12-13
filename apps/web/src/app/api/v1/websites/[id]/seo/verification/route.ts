import { NextResponse } from "next/server";
import { saveWebsiteVerificationRecord } from "@/server/publishing/seo.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    return NextResponse.json({ data: await saveWebsiteVerificationRecord(id, body) }, { status: 201 });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
