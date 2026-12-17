import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import { createSalesDemo, listSalesDemos } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listSalesDemos(actor, {
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ?? undefined,
      demoType: sp.get("demoType") ?? undefined,
      page: sp.get("page") !== null ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") !== null ? Number(sp.get("pageSize")) : undefined,
    });
    return successResponse(data);
  } catch (err) {
    return respondSalesApiError(err, "SALES_DEMOS_FAILED", "Failed to load demo requests.");
  }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const created = await createSalesDemo(actor, parsed.data);
    return successResponse(created, 201);
  } catch (err) {
    return respondSalesApiError(err, "SALES_DEMO_CREATE_FAILED", "Failed to schedule demo.");
  }
}
