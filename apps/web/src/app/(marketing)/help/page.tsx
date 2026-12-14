import type { Metadata } from "next";
import { getPrismaClient } from "@arclivo/database/client";
import { listPublishedMarketingArticles } from "@/server/marketing/marketing-cms.service";
import {
  helpCategories,
  helpDocumentationCatalog,
} from "@/features/marketing/help-center/help-catalog";
import {
  HelpCenterPage,
  type PublicHelpArticleView,
} from "@/features/marketing/help-center/HelpCenterPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Help Center — Arclivo School Cloud Documentation",
  description:
    "Step-by-step operational guides for school administration, student admissions, attendance, fees, website publishing, and companion mobile experiences.",
  alternates: { canonical: "/help" },
};

export default async function HelpCenterRoute() {
  const dbHelp = await listPublishedMarketingArticles({
    articleKind: "HELP",
    limit: 40,
  });

  let legacyKb: {
    slug: string;
    title: string;
    summary: string | null;
    categoryKey: string;
    publishedAt: Date | null;
  }[] = [];

  try {
    legacyKb = await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.public_kb_resolution', 'enabled', true)`;
      return tx.knowledgeBaseArticle.findMany({
        where: { audience: "PUBLIC", status: "PUBLISHED", publishedAt: { not: null } },
        orderBy: { publishedAt: "desc" },
        take: 40,
        select: { slug: true, title: true, summary: true, categoryKey: true, publishedAt: true },
      });
    });
  } catch {
    legacyKb = [];
  }

  const map = new Map<string, PublicHelpArticleView>();

  for (const item of helpDocumentationCatalog) {
    map.set(item.slug, {
      slug: item.slug,
      categorySlug: item.categorySlug,
      title: item.title,
      summary: item.summary,
      productName: item.productName,
      productRoute: item.productRoute,
      lastReviewed: item.lastReviewed,
      curatedPopular: item.curatedPopular,
      previewNotice: item.previewNotice,
    });
  }

  for (const row of legacyKb) {
    if (!map.has(row.slug)) {
      map.set(row.slug, {
        slug: row.slug,
        categorySlug: row.categoryKey || "getting-started",
        title: row.title,
        summary: row.summary || "Published platform guidance article.",
        productName: "School ERP",
        productRoute: "/product",
        lastReviewed: row.publishedAt ? row.publishedAt.toISOString().slice(0, 10) : "Published",
      });
    }
  }

  for (const row of dbHelp) {
    map.set(row.slug, {
      slug: row.slug,
      categorySlug: row.categorySlug,
      title: row.title,
      summary: row.summary,
      productName: "Arclivo Platform",
      productRoute: row.relatedProductRoutes[0] ?? "/product",
      lastReviewed: row.publishedAt ? row.publishedAt.toISOString().slice(0, 10) : "Published",
      curatedPopular: row.featured,
    });
  }

  return (
    <HelpCenterPage
      articles={Array.from(map.values())}
      categories={helpCategories}
    />
  );
}
