import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { importCompanyBankStatement, listCompanyBankStatements } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listCompanyBankStatements(actor)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_RECONCILIATIONS_FAILED", "Could not load company bank reconciliations."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await importCompanyBankStatement(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "COMPANY_STATEMENT_IMPORT_FAILED", "Could not import the company bank statement."); }
}
