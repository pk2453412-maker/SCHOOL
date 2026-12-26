import { Story } from "../reading/Reader";
import { editorialPhotos } from "../content/editorial-photos";
import { resourceCovers } from "./resource-covers";
import type { EditorialPhoto } from "../shared/EditorialImage";
import { resourceCategories } from "./resource-catalog";

export interface PublicResourceDetailView {
  slug: string;
  categorySlug: string;
  title: string;
  subtitle: string;
  summary: string;
  byline: string;
  publishedAt: string;
  readingMinutes: number;
  cover?: EditorialPhoto | undefined;
  relatedProducts: readonly { label: string; href: string }[];
  sections: readonly {
    id: string;
    heading: string;
    paragraphs: readonly string[];
  }[];
}

export function ResourceArticlePage({
  article,
  relatedArticles,
}: {
  article: PublicResourceDetailView;
  relatedArticles: readonly { slug: string; title: string; readingMinutes: number }[];
}) {
  const categoryLabel =
    resourceCategories.find((c) => c.slug === article.categorySlug)?.label ?? article.categorySlug;

  return (
    <Story
      home={["Resources", "/resources"]}
      title={article.title}
      subtitle={article.subtitle || article.summary}
      byline={article.byline}
      publishedAt={article.publishedAt}
      category={categoryLabel}
      minutes={article.readingMinutes}
      photo={
        article.cover ??
        resourceCovers[article.slug] ??
        editorialPhotos["campus-library-collaboration"]
      }
      sections={article.sections}
      related={relatedArticles}
      products={article.relatedProducts}
    />
  );
}
