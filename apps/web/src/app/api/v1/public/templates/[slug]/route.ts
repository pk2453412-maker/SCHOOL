import { errorResponse, successResponse } from "@/server/api-response";
import { getPublicWebsiteTemplateBySlug } from "@/server/marketing/public-templates.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const tpl = getPublicWebsiteTemplateBySlug(slug);
  if (!tpl) {
    return errorResponse("TEMPLATE_NOT_FOUND", "Website template not found.", 404);
  }

  return successResponse({
    slug: tpl.key,
    name: tpl.name,
    description: tpl.description,
    category: tpl.category,
    version: tpl.version,
    entitlementTier: tpl.entitlementTier ?? (tpl.isPremium ? "premium" : "standard"),
    previewSummary: tpl.previewSummary,
    theme: { colors: tpl.theme.colors, typography: tpl.theme.typography },
    pages: tpl.pages.map((p) => ({
      slug: p.slug || "home",
      title: p.title,
      pageType: p.pageType,
      seoDescription: p.seoDescription,
    })),
  });
}
