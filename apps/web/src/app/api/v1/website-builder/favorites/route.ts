import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import {
  addUserComponentFavorite,
  listUserComponentFavorites,
} from "@/server/website-component-library.service";

export async function GET() {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;

  try {
    const data = await listUserComponentFavorites(auth.actor);
    return NextResponse.json({ data });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}

export async function POST(request: Request) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;

  try {
    const data = await addUserComponentFavorite(auth.actor, parsed.body);
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
