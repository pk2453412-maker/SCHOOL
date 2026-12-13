import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listInventoryBalances } from "@/server/operations/inventory.service";
import { inventoryListQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try { return successResponse({ balances: await listInventoryBalances(inventoryListQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))) }); }
  catch (error) { return handleSchoolApiError(error); }
}
