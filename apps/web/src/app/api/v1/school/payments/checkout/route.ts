import { NextRequest } from "next/server";
import { onlineCheckoutSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { createStudentFeeCheckoutOrder } from "@/server/finance/gateway.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const parsed = onlineCheckoutSchema.parse(await req.json());
    const order = await createStudentFeeCheckoutOrder(parsed);
    return successResponse({ order }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
