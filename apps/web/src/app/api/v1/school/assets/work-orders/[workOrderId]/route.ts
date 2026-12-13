import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateAssetWorkOrder } from "@/server/operations/assets.service";
export async function PATCH(request: Request, { params }: { params: Promise<{ workOrderId: string }> }) {
  try { return successResponse({ workOrder: await updateAssetWorkOrder((await params).workOrderId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
