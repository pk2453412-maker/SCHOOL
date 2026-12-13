import { NextRequest } from "next/server";
import { feeRefundCreateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { createAndApproveOrCompleteRefund } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const parsed = feeRefundCreateSchema.parse(await req.json());
    const result = await createAndApproveOrCompleteRefund(parsed);
    return successResponse({ refund: result }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
