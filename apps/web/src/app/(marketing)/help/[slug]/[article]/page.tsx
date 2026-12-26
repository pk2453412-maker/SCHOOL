import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { helpDocumentationCatalog } from "@/features/marketing/help-center/help-catalog";
import { HelpArticlePage } from "@/features/marketing/help-center/HelpArticlePage";

export function generateStaticParams() {
  return helpDocumentationCatalog.map((guide) => ({
    slug: guide.categorySlug,
    article: guide.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; article: string }>;
}): Promise<Metadata> {
  const { article } = await params;
  const found = helpDocumentationCatalog.find((item) => item.slug === article);
  if (!found) {
    return { title: "Guide Not Found — Arclivo Help Center" };
  }
  return {
    title: `${found.title} — Arclivo Help Center`,
    description: found.summary,
    alternates: { canonical: `/help/${found.slug}` },
  };
}

export default async function HelpCategoryArticleRoute({
  params,
}: {
  params: Promise<{ slug: string; article: string }>;
}) {
  const { article } = await params;
  const found = helpDocumentationCatalog.find((item) => item.slug === article);
  if (!found) {
    notFound();
  }

  const idx = helpDocumentationCatalog.findIndex((item) => item.slug === found.slug);
  const siblingGuides = helpDocumentationCatalog
    .filter((item) => item.categorySlug === found.categorySlug)
    .map((item) => ({ slug: item.slug, title: item.title }));

  const prevGuide =
    idx > 0
      ? {
          slug: helpDocumentationCatalog[idx - 1]!.slug,
          title: helpDocumentationCatalog[idx - 1]!.title,
        }
      : null;
  const nextGuide =
    idx >= 0 && idx < helpDocumentationCatalog.length - 1
      ? {
          slug: helpDocumentationCatalog[idx + 1]!.slug,
          title: helpDocumentationCatalog[idx + 1]!.title,
        }
      : null;

  return (
    <HelpArticlePage
      guide={found}
      siblingGuides={siblingGuides}
      prevGuide={prevGuide}
      nextGuide={nextGuide}
    />
  );
}
