import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import { createSalesFollowUp, listSalesFollowUps } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listSalesFollowUps(actor, {
      page: Number(sp.get("page") ?? 0),
      bucket: sp.get("bucket") ?? undefined,
      priority: sp.get("priority") ?? undefined,
      q: sp.get("q") ?? undefined,
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
    });
    return successResponse(data);
  } catch (err) {
    return respondSalesApiError(err, "SALES_FOLLOWUPS_FAILED", "Failed to load follow-ups.");
  }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const created = await createSalesFollowUp(actor, parsed.data);
    return successResponse(created, 201);
  } catch (err) {
    return respondSalesApiError(err, "SALES_FOLLOWUP_CREATE_FAILED", "Failed to create follow-up.");
  }
}
