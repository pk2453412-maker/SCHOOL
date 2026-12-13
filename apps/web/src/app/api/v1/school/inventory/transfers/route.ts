import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createInventoryTransfer, listInventoryTransfers } from "@/server/operations/inventory.service";
import { inventoryTransferListQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try { return successResponse({ transfers: await listInventoryTransfers(inventoryTransferListQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: Request) {
  try { return successResponse({ transfer: await createInventoryTransfer(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
