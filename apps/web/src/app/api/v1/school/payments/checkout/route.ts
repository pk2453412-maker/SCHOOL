import { z } from "zod";
import { NextRequest } from "next/server";
import { onlineCheckoutSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { createStudentFeeCheckoutOrder } from "@/server/finance/gateway.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed =
      body?.resumeOrderId !== undefined
        ? z.object({ studentId: z.uuid(), resumeOrderId: z.uuid() }).strict().parse(body)
        : onlineCheckoutSchema.parse(body);
    const order = await createStudentFeeCheckoutOrder(parsed);
    return successResponse({ order }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
