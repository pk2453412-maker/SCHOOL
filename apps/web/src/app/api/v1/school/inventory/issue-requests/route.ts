import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createInventoryIssueRequest, listInventoryIssueRequests } from "@/server/operations/inventory.service";
import { inventoryIssueRequestListQuerySchema } from "@arclivo/operations/inventory";

export async function GET(request: NextRequest) {
  try { return successResponse({ requests: await listInventoryIssueRequests(inventoryIssueRequestListQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: Request) {
  try { return successResponse({ request: await createInventoryIssueRequest(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
