import { NextResponse } from "next/server";
import { decideCmsEntryApproval } from "@/server/cms/cms.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const raw = (await parseSafeJson(request).catch(() => ({}))) as { comment?: string };
    return NextResponse.json({
      data: await decideCmsEntryApproval(id, { decision: "CHANGES_REQUESTED", comment: raw?.comment }),
    });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
