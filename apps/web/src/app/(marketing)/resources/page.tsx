import type { Metadata } from "next";
import { listPublishedMarketingArticles } from "@/server/marketing/marketing-cms.service";
import { resourceCovers } from "@/features/marketing/resources/resource-covers";
import {
  editorialResourceCatalog,
  resourceCategories,
} from "@/features/marketing/resources/resource-catalog";
import {
  ResourcesJournalPage,
  type PublicResourceSummaryView,
} from "@/features/marketing/resources/ResourcesJournalPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Resources & Institutional Journal — Arclivo School Cloud",
  description:
    "Editorial guides on school ERP evaluation, fee and accounting integrity, custom school websites, and safe mobile architecture.",
  alternates: { canonical: "/resources" },
};

export default async function ResourcesRoute() {
  const dbPublished = await listPublishedMarketingArticles({
    articleKind: "RESOURCE",
    limit: 30,
  });

  const combinedMap = new Map<string, PublicResourceSummaryView>();

  for (const item of editorialResourceCatalog) {
    if (item.status !== "PUBLISHED") continue;
    combinedMap.set(item.slug, {
      slug: item.slug,
      categorySlug: item.categorySlug,
      title: item.title,
      subtitle: item.subtitle,
      summary: item.summary,
      byline: item.byline,
      publishedAt: item.publishedAt,
      readingMinutes: item.readingMinutes,
      featured: Boolean(item.featured),
      cover: resourceCovers[item.slug],
    });
  }

  for (const row of dbPublished) {
    combinedMap.set(row.slug, {
      slug: row.slug,
      categorySlug: row.categorySlug,
      title: row.title,
      subtitle: row.subtitle ?? "",
      summary: row.summary,
      byline: row.authorByline,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString().slice(0, 10) : "Published",
      readingMinutes: row.readingMinutes,
      featured: row.featured,
    });
  }

  return (
    <ResourcesJournalPage
      articles={Array.from(combinedMap.values())}
      categories={resourceCategories}
    />
  );
}
