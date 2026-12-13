import { NextResponse } from "next/server";
import { submitCmsEntryForReview } from "@/server/cms/cms.service";
import { handleCmsApiError } from "@/server/cms/cms-api-helpers";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await submitCmsEntryForReview(id) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
