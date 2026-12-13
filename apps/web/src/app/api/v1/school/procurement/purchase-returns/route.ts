import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  createPurchaseReturnRequest,
  listPurchaseReturns,
} from "@/server/operations/procurement.service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    return successResponse({
      returns: await listPurchaseReturns({
        limit: Number(url.searchParams.get("limit") ?? 50),
        status: url.searchParams.get("status") ?? undefined,
      }),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    return successResponse(
      { purchaseReturn: await createPurchaseReturnRequest(await request.json()) },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
