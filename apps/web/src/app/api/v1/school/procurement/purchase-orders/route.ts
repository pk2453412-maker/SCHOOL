import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { issuePurchaseOrder } from "@/server/operations/procurement.service";
export async function POST(request: Request) {
  try { return successResponse({ purchaseOrder: await issuePurchaseOrder(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
