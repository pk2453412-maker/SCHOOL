import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import { loadBuilderWorkspaceData, saveWebsiteFullDraft } from "@/server/website-builder.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  try {
    const workspace = await loadBuilderWorkspaceData(auth.actor, id);
    return NextResponse.json({ data: workspace });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;
  const { id } = await context.params;
  try {
    const result = await saveWebsiteFullDraft(auth.actor, id, parsed.body);
    return NextResponse.json({ data: result });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
