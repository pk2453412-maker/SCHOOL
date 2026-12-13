import { NextResponse } from "next/server";
import { z } from "zod";
import { toggleWebsiteRedirectRule } from "@/server/publishing/seo.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; redirectId: string }> },
) {
  try {
    const { id, redirectId } = await context.params;
    const parsed = z.object({ isEnabled: z.boolean() }).strict().parse(await request.json().catch(() => ({})));
    return NextResponse.json({ data: await toggleWebsiteRedirectRule(id, redirectId, parsed.isEnabled) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
