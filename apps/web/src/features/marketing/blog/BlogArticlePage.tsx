import { Story } from "../reading/Reader";
import { editorialPhotos } from "../content/editorial-photos";
import { blogArticlesCatalog, blogTopics, type BlogArticleEntry } from "./blog-catalog";

export function BlogArticlePage({ article }: { article: BlogArticleEntry }) {
  const topicLabel =
    blogTopics.find((t) => t.slug === article.topicSlug)?.label ?? "School Insights";

  const relatedArticles = article.relatedSlugs
    .map((slug) => blogArticlesCatalog.find((a) => a.slug === slug))
    .filter((item): item is BlogArticleEntry => Boolean(item));

  return (
    <Story
      home={["Arclivo Blog", "/blog"]}
      title={article.title}
      subtitle={article.subtitle || article.summary}
      byline={article.attribution}
      category={topicLabel}
      minutes={article.readingMinutes}
      photo={editorialPhotos[article.coverPhoto]}
      sections={article.sections}
      related={relatedArticles}
      products={article.relatedProducts}
    />
  );
}
