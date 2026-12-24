import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { recordCompanySalaryPayment } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ salaryPaymentId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { salaryPaymentId } = await context.params;
  try { return successResponse(await recordCompanySalaryPayment(actor, salaryPaymentId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_SALARY_PAYMENT_FAILED", "Could not record the salary payment."); }
}
