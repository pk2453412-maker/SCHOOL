import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createInventoryStocktake, listInventoryStocktakes } from "@/server/operations/inventory.service";
import { inventoryStocktakeListQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try { return successResponse({ stocktakes: await listInventoryStocktakes(inventoryStocktakeListQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: Request) {
  try { return successResponse({ stocktake: await createInventoryStocktake(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
