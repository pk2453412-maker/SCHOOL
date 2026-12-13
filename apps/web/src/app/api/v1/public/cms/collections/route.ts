import { NextResponse } from "next/server";
import { resolveVerifiedPublicSchoolContext } from "@/server/cms/cms-auth";
import { loadPublicCmsContextForSchool } from "@/server/cms/public-cms.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await resolveVerifiedPublicSchoolContext();
  if (!ctx) {
    return NextResponse.json({ error: { code: "UNKNOWN_SCHOOL_HOST", message: "School domain unavailable." } }, { status: 404 });
  }
  const locale = new URL(request.url).searchParams.get("locale") ?? "en";
  const cms = await loadPublicCmsContextForSchool(ctx.schoolId, locale);
  return NextResponse.json({ data: cms.collections });
}
