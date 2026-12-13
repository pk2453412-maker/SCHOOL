import { NextResponse } from "next/server";
import { handleBuilderApiError, requireBuilderActor } from "@/server/website-builder-api-helpers";
import { removeUserComponentFavorite } from "@/server/website-component-library.service";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;

  const { id } = await context.params;
  try {
    const data = await removeUserComponentFavorite(auth.actor, decodeURIComponent(id));
    return NextResponse.json({ data });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
