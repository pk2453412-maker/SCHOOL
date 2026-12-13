import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listInventoryMovements, recordInventoryMovement } from "@/server/operations/inventory.service";
import { inventoryListQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try { return successResponse({ movements: await listInventoryMovements(inventoryListQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: Request) {
  try { return successResponse({ movement: await recordInventoryMovement(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
