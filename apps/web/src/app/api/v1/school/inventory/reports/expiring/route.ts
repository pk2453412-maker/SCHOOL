import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listExpiringInventoryBatches } from "@/server/operations/inventory.service";
import { inventoryExpiryReportQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const query = inventoryExpiryReportQuerySchema.parse(Object.fromEntries(params));
    return successResponse({ batches: await listExpiringInventoryBatches(query) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
