import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createCompanyFinanceRecord, listCompanyFinanceRecords } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const kind = request.nextUrl.searchParams.get("kind") === "INCOME" ? "INCOME" : "EXPENSE";
  const page = Number(request.nextUrl.searchParams.get("page") ?? "0");
  const pageSize = Number(request.nextUrl.searchParams.get("pageSize") ?? "25");
  if (!Number.isInteger(page) || !Number.isInteger(pageSize)) return errorResponse("INVALID_PAGINATION", "Page values must be whole numbers.", 400);
  try { return successResponse(await listCompanyFinanceRecords(actor, kind, page, pageSize)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_FINANCE_RECORDS_FAILED", "Could not load company finance records."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createCompanyFinanceRecord(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "COMPANY_FINANCE_RECORD_CREATE_FAILED", "Could not save the company finance record."); }
}
