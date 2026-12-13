import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createInventoryWarehouse, listInventoryWarehouses } from "@/server/operations/inventory.service";
import { inventoryWarehouseListQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try { return successResponse({ warehouses: await listInventoryWarehouses(inventoryWarehouseListQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: Request) {
  try { return successResponse({ warehouse: await createInventoryWarehouse(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
