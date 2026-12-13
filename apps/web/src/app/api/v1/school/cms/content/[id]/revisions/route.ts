import { NextResponse } from "next/server";
import { z } from "zod";
import { listEntryRevisions, restoreRevisionIntoDraft } from "@/server/cms/cms.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await listEntryRevisions(id) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = z.object({ revisionId: z.uuid() }).strict().parse(await parseSafeJson(request));
    return NextResponse.json({ data: await restoreRevisionIntoDraft(id, body.revisionId) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
