import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { listSalesProspects } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listSalesProspects(actor, {
      q: sp.get("q") ?? undefined,
      stage: sp.get("stage") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortDir: sp.get("sortDir") ?? undefined,
      page: sp.get("page") !== null ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") !== null ? Number(sp.get("pageSize")) : undefined,
    });
    return successResponse(data);
  } catch (err) {
    return respondSalesApiError(err, "SALES_PROSPECTS_FAILED", "Failed to load prospects.");
  }
}
