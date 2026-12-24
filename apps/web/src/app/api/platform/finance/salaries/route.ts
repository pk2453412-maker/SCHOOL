import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createCompanyPayrollDraft, listCompanyPayrolls } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listCompanyPayrolls(actor)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_PAYROLLS_FAILED", "Could not load company salary batches."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createCompanyPayrollDraft(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "COMPANY_PAYROLL_DRAFT_FAILED", "Could not prepare the company salary draft."); }
}
