import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getCompanyBankStatementDetail, matchCompanyBankStatementEntry } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ statementId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const { statementId } = await params;
  try { return successResponse(await getCompanyBankStatementDetail(actor, statementId)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_RECONCILIATION_DETAIL_FAILED", "Could not load the bank statement reconciliation."); }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ statementId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const { statementId } = await params;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await matchCompanyBankStatementEntry(actor, statementId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_RECONCILIATION_MATCH_FAILED", "Could not match this statement row."); }
}
