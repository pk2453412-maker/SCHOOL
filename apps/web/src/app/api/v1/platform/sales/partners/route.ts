import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listSalesPartnerDirectory } from "@/server/marketing/sales-partner-admin.service";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try {
    const query = request.nextUrl.searchParams;
    return successResponse(await listSalesPartnerDirectory(actor, {
      q: query.get("q") ?? undefined,
      page: query.has("page") ? Number(query.get("page")) : 0,
      pageSize: query.has("pageSize") ? Number(query.get("pageSize")) : 25,
    }));
  } catch (error) { return respondSalesApiError(error, "PARTNER_DIRECTORY_FAILED", "Could not load the Sales Partner directory."); }
}
