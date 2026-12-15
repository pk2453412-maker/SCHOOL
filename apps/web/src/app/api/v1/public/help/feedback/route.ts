import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkPublicRateLimit, extractClientKey } from "@/server/marketing/rate-limiter";
import { helpDocumentationCatalog } from "@/features/marketing/help-center/help-catalog";

const feedbackBodySchema = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  helpful: z.boolean(),
});

const aggregateFeedbackCounts = new Map<string, { helpful: number; notHelpful: number }>();

export async function POST(request: NextRequest) {
  const clientKey = `help-feedback:${extractClientKey(request.headers)}`;
  const rate = checkPublicRateLimit(clientKey, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Feedback rate limit reached. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request JSON." }, { status: 400 });
  }

  const parsed = feedbackBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid feedback payload." }, { status: 400 });
  }

  const validArticle = helpDocumentationCatalog.some((g) => g.slug === parsed.data.slug);
  if (!validArticle) {
    return NextResponse.json({ error: "Unknown public article slug." }, { status: 404 });
  }

  const current = aggregateFeedbackCounts.get(parsed.data.slug) ?? {
    helpful: 0,
    notHelpful: 0,
  };
  if (parsed.data.helpful) {
    current.helpful += 1;
  } else {
    current.notHelpful += 1;
  }
  aggregateFeedbackCounts.set(parsed.data.slug, current);

  return NextResponse.json(
    {
      recorded: true,
      slug: parsed.data.slug,
      totals: current,
    },
    { status: 200 },
  );
}
