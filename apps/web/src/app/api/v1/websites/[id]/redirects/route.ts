import { NextResponse } from "next/server";
import { createWebsiteRedirectRule, listWebsiteRedirects } from "@/server/publishing/seo.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await listWebsiteRedirects(id) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    return NextResponse.json({ data: await createWebsiteRedirectRule(id, body) }, { status: 201 });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
