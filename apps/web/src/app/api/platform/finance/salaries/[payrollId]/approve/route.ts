import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { approveCompanyPayroll } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest, context: { params: Promise<{ payrollId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(_request);
  if (!parsed.ok) return parsed.response;
  const { payrollId } = await context.params;
  try { return successResponse(await approveCompanyPayroll(actor, payrollId, (parsed.data as { reason?: unknown })?.reason)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_PAYROLL_APPROVE_FAILED", "Could not approve the salary batch."); }
}
