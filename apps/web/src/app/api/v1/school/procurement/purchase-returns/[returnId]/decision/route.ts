import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { decidePurchaseReturn } from "@/server/operations/procurement.service";

export async function PATCH(request: Request, context: { params: Promise<{ returnId: string }> }) {
  try {
    const { returnId } = await context.params;
    return successResponse({
      purchaseReturn: await decidePurchaseReturn(returnId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
