import { NextResponse } from "next/server";
import {
  handleBuilderApiError,
  parseBuilderJsonBody,
  requireBuilderActor,
} from "@/server/website-builder-api-helpers";
import { createPlatformWebsitePreview, PlatformWebsiteError } from "@/server/platform/platform-website.service";
import { createSchoolWebsitePreview, SchoolWebsiteError } from "@/server/school/school-website.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;
  const parsed = await parseBuilderJsonBody(request);
  if (parsed.response) return parsed.response;
  const { id } = await context.params;
  const body = parsed.body as { releaseId?: string | null; pageSlug?: string };

  try {
    if (auth.actor.kind === "platform") {
      const res = await createPlatformWebsitePreview(
        auth.actor.actor,
        id,
        { releaseId: body.releaseId ?? null, pageSlug: body.pageSlug ?? "" },
      );
      return NextResponse.json({ data: res });
    }
    const res = await createSchoolWebsitePreview(
      auth.actor.actor,
      body.releaseId ?? null,
      body.pageSlug ?? "",
    );
    return NextResponse.json({ data: res });
  } catch (err) {
    if (err instanceof SchoolWebsiteError || err instanceof PlatformWebsiteError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    return handleBuilderApiError(err);
  }
}
