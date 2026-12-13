import { NextResponse } from "next/server";
import { websiteTemplateRegistry } from "@arclivo/website-builder";
import { requireBuilderActor } from "@/server/website-builder-api-helpers";

export async function GET(request: Request) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const category = url.searchParams.get("category")?.trim().toLowerCase() ?? "";
  const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
  const tier = url.searchParams.get("tier")?.trim().toLowerCase() ?? "";

  const data = websiteTemplateRegistry
    .filter((tpl) => {
      if (category && category !== "all" && tpl.category !== category) return false;
      if (tier === "standard" && tpl.isPremium) return false;
      if (tier === "premium" && !tpl.isPremium) return false;
      if (search) {
        const hay = `${tpl.key} ${tpl.name} ${tpl.description} ${tpl.category}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .map((tpl) => ({
      key: tpl.key,
      version: tpl.version,
      name: tpl.name,
      description: tpl.description,
      category: tpl.category,
      available: tpl.available,
      isPremium: Boolean(tpl.isPremium),
      entitlementTier: tpl.entitlementTier ?? (tpl.isPremium ? "premium" : "standard"),
      previewSummary: tpl.previewSummary,
      headerVariant: tpl.headerVariant,
      footerVariant: tpl.footerVariant,
      pageCount: tpl.pages.length,
      thumbnailDataUri: tpl.thumbnailDataUri ?? null,
      variations: tpl.variations ?? [],
      theme: tpl.theme,
    }));

  return NextResponse.json({ data, meta: { total: data.length } });
}
