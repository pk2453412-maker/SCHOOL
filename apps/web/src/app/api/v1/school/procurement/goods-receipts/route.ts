import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { receivePurchaseOrder } from "@/server/operations/procurement.service";
export async function POST(request: Request) {
  try { return successResponse({ receipt: await receivePurchaseOrder(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
