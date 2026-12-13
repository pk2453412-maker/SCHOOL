import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import { createBuilderCheckpoint } from "@/server/website-builder.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;
  const { id } = await context.params;
  const reason =
    typeof (parsed.body as { reason?: string })?.reason === "string"
      ? (parsed.body as { reason: string }).reason
      : "Manual designer checkpoint";

  try {
    const checkpoint = await createBuilderCheckpoint(auth.actor, id, reason);
    return NextResponse.json({ data: checkpoint }, { status: 201 });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
