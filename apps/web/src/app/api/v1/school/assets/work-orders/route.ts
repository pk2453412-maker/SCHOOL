import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createAssetWorkOrder, listAssetWorkOrders } from "@/server/operations/assets.service";
export async function GET(request: NextRequest) {
  try { return successResponse({ workOrders: await listAssetWorkOrders({ limit: Number(request.nextUrl.searchParams.get("limit") ?? 50) }) }); }
  catch (error) { return handleSchoolApiError(error); }
}
export async function POST(request: Request) {
  try { return successResponse({ workOrder: await createAssetWorkOrder(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
