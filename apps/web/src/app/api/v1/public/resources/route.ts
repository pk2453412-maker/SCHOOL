import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listPublishedMarketingArticles } from "@/server/marketing/marketing-cms.service";
import { editorialResourceCatalog } from "@/features/marketing/resources/resource-catalog";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const category = sp.get("category")?.trim().toLowerCase() ?? "all";
  const q = sp.get("q")?.trim().toLowerCase() ?? "";

  const dbPublished = await listPublishedMarketingArticles({
    articleKind: "RESOURCE",
    categorySlug: category,
    q,
  });

  const dbSlugs = new Set(dbPublished.map((d) => d.slug));
  const staticPublished = editorialResourceCatalog
    .filter((item) => item.status === "PUBLISHED" && !dbSlugs.has(item.slug))
    .filter((item) => category === "all" || item.categorySlug === category)
    .filter(
      (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q),
    )
    .map((item) => ({
      slug: item.slug,
      categorySlug: item.categorySlug,
      title: item.title,
      subtitle: item.subtitle,
      summary: item.summary,
      authorByline: item.byline,
      readingMinutes: item.readingMinutes,
      featured: Boolean(item.featured),
      publishedAt: item.publishedAt,
    }));

  const items = [...dbPublished, ...staticPublished];
  return successResponse({ total: items.length, items });
}
