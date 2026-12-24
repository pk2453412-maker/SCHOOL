import type { NextRequest } from "next/server";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createCompanyTaxRecord, listCompanyTaxRecords } from "@/server/platform/company-finance.service";
import { successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listCompanyTaxRecords(actor)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_TAX_RECORDS_FAILED", "Could not load company tax records."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createCompanyTaxRecord(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "COMPANY_TAX_RECORD_CREATE_FAILED", "Could not create the company tax record."); }
}
