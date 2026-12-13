import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { decideInventoryStocktake } from "@/server/operations/inventory.service";

export async function PATCH(request: Request, { params }: { params: Promise<{ stocktakeId: string }> }) {
  try { return successResponse({ stocktake: await decideInventoryStocktake((await params).stocktakeId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
