import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedMarketingArticleBySlug } from "@/server/marketing/marketing-cms.service";
import { sanitizeMarketingContent } from "@/server/marketing/marketing-schemas";
import { editorialResourceCatalog } from "@/features/marketing/resources/resource-catalog";
import { resourceCovers } from "@/features/marketing/resources/resource-covers";
import {
  ResourceArticlePage,
  type PublicResourceDetailView,
} from "@/features/marketing/resources/ResourceArticlePage";

export const dynamic = "force-dynamic";

function parseMarkdownToSections(markdown: string): {
  id: string;
  heading: string;
  paragraphs: string[];
}[] {
  const clean = sanitizeMarketingContent(markdown);
  const blocks = clean.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const sections: { id: string; heading: string; paragraphs: string[] }[] = [];
  let current: { id: string; heading: string; paragraphs: string[] } = {
    id: "overview",
    heading: "Overview",
    paragraphs: [],
  };

  for (const block of blocks) {
    if (block.startsWith("## ") || block.startsWith("# ")) {
      if (current.paragraphs.length > 0) sections.push(current);
      const headingText = block.replace(/^#{1,3}\s+/, "").trim();
      const id = headingText.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `section-${sections.length + 1}`;
      current = { id, heading: headingText, paragraphs: [] };
    } else {
      current.paragraphs.push(block.replace(/\r?\n/g, " "));
    }
  }
  if (current.paragraphs.length > 0) sections.push(current);
  return sections;
}

async function resolvePublishedResource(slug: string): Promise<PublicResourceDetailView | null> {
  const dbItem = await getPublishedMarketingArticleBySlug(slug, "RESOURCE");
  if (dbItem) {
    return {
      slug: dbItem.slug,
      categorySlug: dbItem.categorySlug,
      title: dbItem.title,
      subtitle: dbItem.subtitle ?? "",
      summary: dbItem.summary,
      byline: dbItem.authorByline,
      publishedAt: dbItem.publishedAt ? dbItem.publishedAt.toISOString().slice(0, 10) : "Published",
      readingMinutes: dbItem.readingMinutes,
      relatedProducts: dbItem.relatedProductRoutes.map((route) => ({
        label: route.replace("/products/", "").replace("/", " ") || "Platform",
        href: route,
      })),
      sections: parseMarkdownToSections(dbItem.bodyMarkdown),
    };
  }

  const catalogItem = editorialResourceCatalog.find(
    (item) => item.slug === slug && item.status === "PUBLISHED",
  );
  if (!catalogItem) return null;

  return {
    slug: catalogItem.slug,
    categorySlug: catalogItem.categorySlug,
    title: catalogItem.title,
    subtitle: catalogItem.subtitle,
    summary: catalogItem.summary,
    byline: catalogItem.byline,
    publishedAt: catalogItem.publishedAt,
    readingMinutes: catalogItem.readingMinutes,
    cover: resourceCovers[catalogItem.slug],
    relatedProducts: catalogItem.relatedProducts,
    sections: catalogItem.sections,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await resolvePublishedResource(slug);
  if (!article) {
    return { title: "Article Not Found — Arclivo School Cloud" };
  }
  return {
    title: `${article.title} — Arclivo Resources`,
    description: article.summary,
    alternates: { canonical: `/resources/${article.slug}` },
  };
}

export default async function ResourceDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await resolvePublishedResource(slug);
  if (!article) {
    notFound();
  }

  const relatedArticles = editorialResourceCatalog
    .filter((item) => item.status === "PUBLISHED" && item.slug !== article.slug)
    .slice(0, 3)
    .map((item) => ({
      slug: item.slug,
      title: item.title,
      readingMinutes: item.readingMinutes,
    }));

  return <ResourceArticlePage article={article} relatedArticles={relatedArticles} />;
}
