import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createInventoryItem, listInventoryItems } from "@/server/operations/inventory.service";
import { inventoryItemListQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try { return successResponse({ items: await listInventoryItems(inventoryItemListQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: Request) {
  try { return successResponse({ item: await createInventoryItem(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
