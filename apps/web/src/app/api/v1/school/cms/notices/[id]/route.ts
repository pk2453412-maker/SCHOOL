import { NextResponse } from "next/server";
import { saveNoticeDraft } from "@/server/cms/cms.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await parseSafeJson(request);
    return NextResponse.json({ data: await saveNoticeDraft(body, id) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
