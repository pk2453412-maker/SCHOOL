import { Library } from "../reading/Library";
import { resourceCategories, type ResourceCategoryInfo } from "./resource-catalog";
import type { EditorialPhoto } from "../shared/EditorialImage";
export interface PublicResourceSummaryView {
  slug: string;
  categorySlug: string;
  title: string;
  subtitle: string;
  summary: string;
  byline: string;
  publishedAt: string;
  readingMinutes: number;
  featured: boolean;
  cover?: EditorialPhoto | undefined;
}

export function ResourcesJournalPage({
  articles,
  categories = resourceCategories,
}: {
  articles: readonly PublicResourceSummaryView[];
  categories?: readonly ResourceCategoryInfo[];
}) {
  return <Library kind="resources" topics={categories} items={articles} />;
}
