import { NextResponse } from "next/server";
import { handleBuilderApiError, requireBuilderActor } from "@/server/website-builder-api-helpers";
import { archiveSavedSectionForBuilder } from "@/server/website-builder.service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ sectionId: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const { sectionId } = await context.params;
  const websiteId = new URL(request.url).searchParams.get("websiteId");
  if (!websiteId) {
    return NextResponse.json(
      { error: { code: "MISSING_WEBSITE_ID", message: "websiteId query parameter is required." } },
      { status: 400 },
    );
  }
  try {
    const result = await archiveSavedSectionForBuilder(auth.actor, sectionId, websiteId);
    return NextResponse.json({ data: result });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
