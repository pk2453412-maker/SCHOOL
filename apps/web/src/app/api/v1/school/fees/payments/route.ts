import { NextRequest } from "next/server";
import { feePaymentCreateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { collectStudentFeePayment } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const parsed = feePaymentCreateSchema.parse(await req.json());
    const result = await collectStudentFeePayment(parsed);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
