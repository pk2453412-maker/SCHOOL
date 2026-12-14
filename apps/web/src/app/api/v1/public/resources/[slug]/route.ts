import { errorResponse, successResponse } from "@/server/api-response";
import { getPublishedMarketingArticleBySlug } from "@/server/marketing/marketing-cms.service";
import { editorialResourceCatalog } from "@/features/marketing/resources/resource-catalog";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const dbArticle = await getPublishedMarketingArticleBySlug(slug, "RESOURCE");
  if (dbArticle) {
    return successResponse(dbArticle);
  }

  const staticArticle = editorialResourceCatalog.find(
    (item) => item.slug === slug && item.status === "PUBLISHED",
  );
  if (!staticArticle) {
    return errorResponse("RESOURCE_NOT_FOUND", "Published resource not found.", 404);
  }
  return successResponse(staticArticle);
}
