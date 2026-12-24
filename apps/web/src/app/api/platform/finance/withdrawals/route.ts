import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { listAdminPartnerWithdrawals } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listAdminPartnerWithdrawals(actor, request.nextUrl.searchParams.get("status"))); }
  catch (error) { return respondSalesApiError(error, "ADMIN_PARTNER_WITHDRAWALS_FAILED", "Could not load partner withdrawals."); }
}
