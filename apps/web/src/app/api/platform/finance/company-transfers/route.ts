import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createCompanyAccountTransfer, listCompanyAccountTransfers } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listCompanyAccountTransfers(actor)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_TRANSFERS_FAILED", "Could not load company account transfers."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createCompanyAccountTransfer(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "COMPANY_TRANSFER_CREATE_FAILED", "Could not record the company account transfer."); }
}
