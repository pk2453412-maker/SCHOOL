import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import {
  getComponentMetadataDetail,
  updateComponentMetadataOverride,
} from "@/server/website-component-library.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;

  const { key } = await context.params;
  const decodedKey = decodeURIComponent(key);
  const detail = await getComponentMetadataDetail(decodedKey);
  if (!detail) {
    return NextResponse.json(
      { error: { code: "COMPONENT_NOT_FOUND", message: "Component was not found." } },
      { status: 404 },
    );
  }
  return NextResponse.json({ data: detail });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ key: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;

  const { key } = await context.params;
  const decodedKey = decodeURIComponent(key);
  try {
    const updated = await updateComponentMetadataOverride(auth.actor, decodedKey, parsed.body);
    return NextResponse.json({ data: updated });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
