import { errorResponse, successResponse } from "@/server/api-response";
import { helpDocumentationCatalog } from "@/features/marketing/help-center/help-catalog";
import { getPublishedMarketingArticleBySlug } from "@/server/marketing/marketing-cms.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const dbArticle = await getPublishedMarketingArticleBySlug(slug, "HELP");
  if (dbArticle) {
    return successResponse(dbArticle);
  }

  const found = helpDocumentationCatalog.find((item) => item.slug === slug);
  if (!found) {
    return errorResponse("HELP_ARTICLE_NOT_FOUND", "Help article not found.", 404);
  }
  return successResponse(found);
}
