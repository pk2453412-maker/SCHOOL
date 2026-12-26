import { Library } from "../reading/Library";
import { editorialPhotos } from "../content/editorial-photos";
import { blogArticlesCatalog, blogTopics } from "./blog-catalog";
export function BlogIndexPage() {
  return (
    <Library
      kind="blog"
      topics={blogTopics}
      items={blogArticlesCatalog.map((a) => ({
        slug: a.slug,
        title: a.title,
        summary: a.summary,
        subtitle: a.subtitle,
        readingMinutes: a.readingMinutes,
        categorySlug: a.topicSlug,
        byline: a.attribution,
        cover: editorialPhotos[a.coverPhoto],
        featured: !!a.featured,
      }))}
    />
  );
}
