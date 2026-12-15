import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkPublicRateLimit, extractClientKey } from "@/server/marketing/rate-limiter";
import {
  executeSafePublicWebsiteAudit,
  WebsiteAuditError,
} from "@/server/marketing/website-audit.service";
import { analyzePublicHtmlDocument } from "@/features/marketing/tools/website-audit/html-analyzer";

const websiteAuditPayloadSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("url"),
    url: z.string().trim().min(4).max(512),
  }),
  z.object({
    mode: z.literal("html"),
    urlLabel: z.string().trim().min(1).max(200),
    html: z.string().min(10).max(500_000),
  }),
]);

export async function POST(req: NextRequest) {
  const clientKey = `website-audit:${extractClientKey(req.headers)}`;
  const rate = checkPublicRateLimit(clientKey, 8, 60_000);

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded for public website hygiene checks. Retry shortly.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = websiteAuditPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide either a valid public URL or an HTML markup excerpt." },
      { status: 400 },
    );
  }

  if (parsed.data.mode === "html") {
    const report = analyzePublicHtmlDocument({
      mode: "HTML_SNIPPET",
      testedTarget: parsed.data.urlLabel.replace(/[<>]/g, ""),
      html: parsed.data.html,
      brokenLinksChecked: null,
    });
    return NextResponse.json({ report }, { status: 200 });
  }

  try {
    const report = await executeSafePublicWebsiteAudit(parsed.data.url);
    return NextResponse.json({ report }, { status: 200 });
  } catch (err) {
    if (err instanceof WebsiteAuditError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { error: "Website audit failed unexpectedly." },
      { status: 500 },
    );
  }
}
