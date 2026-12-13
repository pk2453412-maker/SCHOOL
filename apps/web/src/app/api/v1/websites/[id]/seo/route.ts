import { NextResponse } from "next/server";
import {
  getWebsiteSeoConfiguration,
  updateWebsitePageSeoSettings,
  updateWebsiteSeoSettings,
} from "@/server/publishing/seo.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await getWebsiteSeoConfiguration(id) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (body && typeof body.websitePageId === "string") {
      return NextResponse.json({ data: await updateWebsitePageSeoSettings(id, body) });
    }
    return NextResponse.json({ data: await updateWebsiteSeoSettings(id, body) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
