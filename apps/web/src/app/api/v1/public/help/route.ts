import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { helpCategories, helpDocumentationCatalog } from "@/features/marketing/help-center/help-catalog";
import { listPublishedMarketingArticles } from "@/server/marketing/marketing-cms.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get("category")?.trim().toLowerCase() ?? "all";
  const dbHelp = await listPublishedMarketingArticles({ articleKind: "HELP", categorySlug: category });
  const dbSlugs = new Set(dbHelp.map((d) => d.slug));

  const staticHelp = helpDocumentationCatalog
    .filter((item) => !dbSlugs.has(item.slug))
    .filter((item) => category === "all" || item.categorySlug === category);

  return successResponse({
    categories: helpCategories,
    total: dbHelp.length + staticHelp.length,
    items: [...dbHelp, ...staticHelp],
  });
}
