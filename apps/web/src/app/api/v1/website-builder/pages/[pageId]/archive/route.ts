import { NextResponse } from "next/server";
import { handleBuilderApiError, requireBuilderActor } from "@/server/website-builder-api-helpers";
import { archiveBuilderPage } from "@/server/website-builder.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ pageId: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const { pageId } = await context.params;
  try {
    const result = await archiveBuilderPage(auth.actor, pageId);
    return NextResponse.json({ data: result });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
