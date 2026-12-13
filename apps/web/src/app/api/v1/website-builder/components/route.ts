import { NextResponse } from "next/server";
import { handleBuilderApiError, requireBuilderActor } from "@/server/website-builder-api-helpers";
import { listComponentMetadataCatalog } from "@/server/website-component-library.service";

export async function GET(request: Request) {
  const auth = await requireBuilderActor();
  if (auth.response) return auth.response;

  try {
    const url = new URL(request.url);
    const { items, manifest } = await listComponentMetadataCatalog({
      category: url.searchParams.get("category") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      tag: url.searchParams.get("tag") ?? undefined,
      websiteType: url.searchParams.get("websiteType") ?? undefined,
      lifecycleStatus: url.searchParams.get("status") ?? undefined,
      tier: url.searchParams.get("tier") ?? undefined,
      includeNonActive: auth.actor.kind === "platform",
    });

    return NextResponse.json({
      data: items,
      meta: {
        totalFiltered: items.length,
        registryCounts: manifest.counts,
      },
    });
  } catch (err) {
    return handleBuilderApiError(err);
  }
}
