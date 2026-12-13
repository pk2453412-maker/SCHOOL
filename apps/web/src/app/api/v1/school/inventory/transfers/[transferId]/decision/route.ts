import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { decideInventoryTransfer } from "@/server/operations/inventory.service";

export async function PATCH(request: Request, context: { params: Promise<{ transferId: string }> }) {
  try { const { transferId } = await context.params; return successResponse({ transfer: await decideInventoryTransfer(transferId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
