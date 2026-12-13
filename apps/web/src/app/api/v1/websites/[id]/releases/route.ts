import { NextResponse } from "next/server";
import {
  createImmutableCandidateRelease,
  listWebsiteReleasesAndStatus,
} from "@/server/publishing/publication.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await listWebsiteReleasesAndStatus(id) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { label?: string; changeSummary?: string };
    return NextResponse.json({ data: await createImmutableCandidateRelease(id, body) }, { status: 201 });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
