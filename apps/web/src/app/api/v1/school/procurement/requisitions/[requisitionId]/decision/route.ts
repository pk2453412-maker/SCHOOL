import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { decidePurchaseRequisition } from "@/server/operations/procurement.service";
export async function PATCH(request: Request, { params }: { params: Promise<{ requisitionId: string }> }) {
  try { return successResponse({ requisition: await decidePurchaseRequisition((await params).requisitionId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
