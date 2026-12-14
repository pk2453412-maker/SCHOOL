import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { listSalesLeads, SalesCrmError } from "@/server/marketing/sales-crm.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listSalesLeads(actor, {
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ?? undefined,
      assignedToUserId: sp.get("assignedToUserId") ?? undefined,
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
    });
    return successResponse(data);
  } catch (err) {
    if (err instanceof SalesCrmError) {
      return errorResponse(err.code, err.message, err.status);
    }
    return errorResponse("SALES_LEADS_FAILED", "Failed to load sales leads.", 500);
  }
}
