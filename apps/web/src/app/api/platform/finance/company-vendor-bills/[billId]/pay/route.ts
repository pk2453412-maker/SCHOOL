import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { recordCompanyVendorPayment } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ billId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { billId } = await context.params;
  try { return successResponse(await recordCompanyVendorPayment(actor, billId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_VENDOR_PAYMENT_FAILED", "Could not record the vendor payment."); }
}
