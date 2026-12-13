import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import { createBuilderPage, loadBuilderWorkspaceData } from "@/server/website-builder.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  try {
    const workspace = await loadBuilderWorkspaceData(auth.actor, id);
    return NextResponse.json({ data: workspace.document.pages });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;
  const { id } = await context.params;
  try {
    const created = await createBuilderPage(auth.actor, id, parsed.body);
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
