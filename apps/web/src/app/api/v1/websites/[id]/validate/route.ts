import { NextResponse } from "next/server";
import { validateWebsiteCandidate } from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await validateWebsiteCandidate(id) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
