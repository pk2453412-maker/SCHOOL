import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { helpDocumentationCatalog } from "@/features/marketing/help-center/help-catalog";
import { listPublishedMarketingArticles } from "@/server/marketing/marketing-cms.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const category = request.nextUrl.searchParams.get("category")?.trim().toLowerCase() ?? "all";

  const dbMatches = await listPublishedMarketingArticles({
    articleKind: "HELP",
    categorySlug: category,
    q,
  });
  const dbSlugs = new Set(dbMatches.map((d) => d.slug));

  const staticMatches = helpDocumentationCatalog
    .filter((item) => !dbSlugs.has(item.slug))
    .filter((item) => category === "all" || item.categorySlug === category)
    .filter(
      (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.steps.some((step) => step.toLowerCase().includes(q)),
    );

  return successResponse({
    query: q,
    total: dbMatches.length + staticMatches.length,
    results: [...dbMatches, ...staticMatches],
  });
}
