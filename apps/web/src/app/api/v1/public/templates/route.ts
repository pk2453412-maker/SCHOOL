import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { listPublicWebsiteTemplates } from "@/server/marketing/public-templates.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const templates = listPublicWebsiteTemplates({
      q: sp.get("q") ?? undefined,
      category: sp.get("category") ?? undefined,
      style: sp.get("style") ?? undefined,
      sort: sp.get("sort") ?? undefined,
    });
    return successResponse({
      total: templates.length,
      templates,
    });
  } catch {
    return errorResponse("TEMPLATES_LIST_FAILED", "Unable to list website templates.", 500);
  }
}
