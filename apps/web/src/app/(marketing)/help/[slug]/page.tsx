import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedMarketingArticleBySlug } from "@/server/marketing/marketing-cms.service";
import { sanitizeMarketingContent } from "@/server/marketing/marketing-schemas";
import { helpDocumentationCatalog } from "@/features/marketing/help-center/help-catalog";
import {
  HelpArticlePage,
  type PublicHelpDetailView,
} from "@/features/marketing/help-center/HelpArticlePage";

export const dynamic = "force-dynamic";

async function resolveHelpGuide(slug: string): Promise<PublicHelpDetailView | null> {
  const dbArticle = await getPublishedMarketingArticleBySlug(slug, "HELP");
  if (dbArticle) {
    const cleanSteps = sanitizeMarketingContent(dbArticle.bodyMarkdown)
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      slug: dbArticle.slug,
      categorySlug: dbArticle.categorySlug,
      title: dbArticle.title,
      summary: dbArticle.summary,
      productName: "Arclivo Platform",
      productRoute: dbArticle.relatedProductRoutes[0] ?? "/product",
      lastReviewed: dbArticle.publishedAt
        ? dbArticle.publishedAt.toISOString().slice(0, 10)
        : "Published",
      prerequisites: ["Authorized campus portal membership for the relevant workflow"],
      steps: cleanSteps.length > 0 ? cleanSteps : [dbArticle.summary],
      troubleshooting:
        "If permissions or settings differ from your institution configuration, check with your school administrator.",
    };
  }

  const found = helpDocumentationCatalog.find((item) => item.slug === slug);
  if (!found) return null;
  return found;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = await resolveHelpGuide(slug);
  if (!guide) {
    return { title: "Guide Not Found — Arclivo Help Center" };
  }
  return {
    title: `${guide.title} — Arclivo Help Center`,
    description: guide.summary,
    alternates: { canonical: `/help/${guide.slug}` },
  };
}

export default async function HelpDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = await resolveHelpGuide(slug);
  if (!guide) {
    notFound();
  }

  const idx = helpDocumentationCatalog.findIndex((item) => item.slug === guide.slug);
  const siblingGuides = helpDocumentationCatalog
    .filter((item) => item.categorySlug === guide.categorySlug)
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
      guide={guide}
      siblingGuides={siblingGuides}
      prevGuide={prevGuide}
      nextGuide={nextGuide}
    />
  );
}
