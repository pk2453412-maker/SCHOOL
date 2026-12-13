import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { countInventoryStocktakeItem } from "@/server/operations/inventory.service";

export async function PATCH(request: Request, { params }: { params: Promise<{ stocktakeId: string; itemId: string }> }) {
  try { const { stocktakeId, itemId } = await params; return successResponse({ item: await countInventoryStocktakeItem(stocktakeId, itemId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
