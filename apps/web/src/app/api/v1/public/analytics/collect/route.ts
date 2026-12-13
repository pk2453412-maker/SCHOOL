import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveVerifiedPublicSchoolContext } from "@/server/cms/cms-auth";
import { recordPublicWebsitePageView } from "@/server/publishing/analytics.service";

const collectSchema = z.object({ pagePath: z.string().min(1).max(200) }).strict();

export async function POST(request: Request) {
  try {
    const ctx = await resolveVerifiedPublicSchoolContext();
    if (!ctx) return NextResponse.json({ data: { recorded: false } }, { status: 404 });
    const raw = await request.json().catch(() => null);
    const parsed = collectSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ data: { recorded: false } }, { status: 400 });
    }
    const res = await recordPublicWebsitePageView({
      schoolId: ctx.schoolId,
      pagePath: parsed.data.pagePath,
      userAgent: request.headers.get("user-agent"),
      referrer: request.headers.get("referer"),
      ownHostname: ctx.hostname,
    });
    return NextResponse.json({ data: res });
  } catch {
    return NextResponse.json({ data: { recorded: false } });
  }
}
