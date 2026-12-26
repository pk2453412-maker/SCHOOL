import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArticlePage } from "@/features/marketing/blog/BlogArticlePage";
import {
  blogArticlesCatalog,
  getBlogArticleBySlug,
} from "@/features/marketing/blog/blog-catalog";
import { editorialPhotos } from "@/features/marketing/content/editorial-photos";

export function generateStaticParams() {
  return blogArticlesCatalog.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) {
    return { title: "Article Not Found | Arclivo Blog" };
  }
  const cover = editorialPhotos[article.coverPhoto];
  return {
    title: `${article.title} | Arclivo Blog`,
    description: article.summary,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      title: `${article.title} | Arclivo School Cloud`,
      description: article.summary,
      type: "article",
      images: cover ? [{ url: cover.src, width: cover.width, height: cover.height, alt: cover.alt }] : undefined,
    },
  };
}

export default async function BlogArticleRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) {
    notFound();
  }
  const cover = editorialPhotos[article.coverPhoto];
  const blogPostingJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.summary,
    image: cover?.src,
    author: {
      "@type": "Organization",
      name: article.attribution,
    },
    publisher: {
      "@type": "Organization",
      name: "ArclivoLabs",
    },
  }).replace(/</g, "\\u003c");
  const jsonLdScript = `<script type="application/ld+json">${blogPostingJsonLd}</script>`;

  return (
    <>
      <div className="contents" dangerouslySetInnerHTML={{ __html: jsonLdScript }} />
      <BlogArticlePage article={article} />
    </>
  );
}
