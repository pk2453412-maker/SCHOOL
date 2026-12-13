import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import {
  createSavedSectionForBuilder,
  loadBuilderWorkspaceData,
} from "@/server/website-builder.service";

export async function GET(request: Request) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const url = new URL(request.url);
  const websiteId = url.searchParams.get("websiteId") ?? undefined;
  try {
    const workspace = await loadBuilderWorkspaceData(auth.actor, websiteId);
    return NextResponse.json({ data: workspace.savedSections });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}

export async function POST(request: Request) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;
  const payload = parsed.body as { websiteId?: string } & Record<string, unknown>;
  try {
    const websiteId = payload.websiteId;
    if (!websiteId) {
      return NextResponse.json(
        { error: { code: "MISSING_WEBSITE_ID", message: "websiteId is required." } },
        { status: 400 },
      );
    }
    const { websiteId: _omit, ...sectionInput } = payload;
    const saved = await createSavedSectionForBuilder(auth.actor, websiteId, sectionInput);
    return NextResponse.json({ data: saved }, { status: 201 });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
