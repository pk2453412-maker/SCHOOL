import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { successResponse } from "@/server/api-response";
import { createInventoryBatch } from "@/server/operations/inventory.service";

export async function POST(request: Request) {
  try { return successResponse({ batch: await createInventoryBatch(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
