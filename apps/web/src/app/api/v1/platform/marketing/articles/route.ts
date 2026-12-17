import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  listAdminMarketingArticles,
  MarketingCmsError,
  saveMarketingArticleDraft,
} from "@/server/marketing/marketing-cms.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const items = await listAdminMarketingArticles(actor);
    return successResponse({ items });
  } catch (err) {
    if (err instanceof MarketingCmsError) return errorResponse(err.code, err.message, err.status);
    console.error("Failed to list platform marketing articles:", err);
    return errorResponse("CMS_LIST_FAILED", "Failed to load marketing content.", 500);
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const body: unknown = await request.json();
    const saved = await saveMarketingArticleDraft(actor, body);
    return successResponse(saved, 201);
  } catch (err) {
    if (err instanceof MarketingCmsError) return errorResponse(err.code, err.message, err.status);
    return errorResponse("CMS_SAVE_FAILED", "Failed to save article draft.", 400);
  }
}
