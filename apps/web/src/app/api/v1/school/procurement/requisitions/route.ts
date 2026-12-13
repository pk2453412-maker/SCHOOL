import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createPurchaseRequisition, listProcurementRecords } from "@/server/operations/procurement.service";

export async function GET(request: NextRequest) {
  try { return successResponse(await listProcurementRecords({ limit: Number(request.nextUrl.searchParams.get("limit") ?? 50), status: request.nextUrl.searchParams.get("status") ?? undefined })); }
  catch (error) { return handleSchoolApiError(error); }
}
export async function POST(request: Request) {
  try { return successResponse({ requisition: await createPurchaseRequisition(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
