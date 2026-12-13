import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import { saveEditorPreferencesForBuilder } from "@/server/website-builder.service";

export async function PATCH(request: Request) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;

  try {
    const updated = await saveEditorPreferencesForBuilder(auth.actor, undefined, parsed.body);
    return NextResponse.json({ data: updated });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
