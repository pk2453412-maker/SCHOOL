import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { dispatchInventoryTransfer } from "@/server/operations/inventory.service";

export async function POST(_request: Request, context: { params: Promise<{ transferId: string }> }) {
  try { const { transferId } = await context.params; return successResponse({ transfer: await dispatchInventoryTransfer(transferId) }); }
  catch (error) { return handleSchoolApiError(error); }
}
