import { NextResponse } from "next/server";
import { getWebsiteTemplate } from "@arclivo/website-builder";
import { requireBuilderActor } from "@/server/website-builder-api-helpers";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const tpl = getWebsiteTemplate(decodeURIComponent(id));
  if (!tpl) {
    return NextResponse.json(
      { error: { code: "TEMPLATE_NOT_FOUND", message: "Website template not found." } },
      { status: 404 },
    );
  }

  return NextResponse.json({
    data: {
      key: tpl.key,
      version: tpl.version,
      name: tpl.name,
      description: tpl.description,
      category: tpl.category,
      available: tpl.available,
      isPremium: Boolean(tpl.isPremium),
      entitlementTier: tpl.entitlementTier ?? (tpl.isPremium ? "premium" : "standard"),
      thumbnailDataUri: tpl.thumbnailDataUri ?? null,
      previewSummary: tpl.previewSummary,
      headerVariant: tpl.headerVariant,
      headerConfig: tpl.headerConfig,
      footerVariant: tpl.footerVariant,
      footerConfig: tpl.footerConfig,
      theme: tpl.theme,
      variations: tpl.variations ?? [],
      navigation: tpl.navigation,
      pages: tpl.pages.map((p) => ({
        slug: p.slug,
        title: p.title,
        kind: p.kind,
        pageType: p.pageType,
        layout: p.layout,
        sectionCount: p.sections.length,
        components: p.sections.map((s) => s.component ?? s.componentId),
      })),
    },
  });
}
