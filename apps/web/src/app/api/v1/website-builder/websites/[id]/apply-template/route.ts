import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import { applyBuilderTemplate } from "@/server/website-builder.service";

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
    const document = await applyBuilderTemplate(auth.actor, id, parsed.body);
    return NextResponse.json({ data: document });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
