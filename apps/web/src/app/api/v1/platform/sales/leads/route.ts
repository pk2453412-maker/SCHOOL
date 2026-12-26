import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createSalesLead, listSalesLeads } from "@/server/marketing/sales-crm.service";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listSalesLeads(actor, {
      handoff: sp.get("handoff") === "1",
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ?? undefined,
      city: sp.get("city") ?? undefined,
      stateProvince: sp.get("stateProvince") ?? undefined,
      leadSource: sp.get("leadSource") ?? undefined,
      followUp: sp.get("followUp") ?? undefined,
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortDir: sp.get("sortDir") ?? undefined,
      assignedToUserId: sp.get("assignedToUserId") ?? undefined,
      page: sp.get("page") !== null ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") !== null ? Number(sp.get("pageSize")) : undefined,
    });
    return successResponse(data);
  } catch (err) {
    return respondSalesApiError(err, "SALES_LEADS_FAILED", "Failed to load sales leads.");
  }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const created = await createSalesLead(actor, parsed.data);
    return successResponse(created, 201);
  } catch (err) {
    return respondSalesApiError(err, "SALES_LEAD_CREATE_FAILED", "Failed to create sales lead.");
  }
}
