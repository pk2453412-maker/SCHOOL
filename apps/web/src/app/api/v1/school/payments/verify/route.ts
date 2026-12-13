import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { verifyStudentFeeCheckout } from "@/server/finance/gateway.service";

const verificationSchema = z.object({
  orderId: z.string().uuid().optional(),
  providerOrderId: z.string().min(1).max(160).optional(),
  provider: z.enum(["RAZORPAY", "CASHFREE"]),
  providerPaymentId: z.string().min(1).max(160).optional(),
  signature: z.string().min(1).max(256).optional(),
}).strict().refine((data) => Boolean(data.orderId || data.providerOrderId), "A payment order reference is required.");

export async function POST(request: NextRequest) {
  try {
    const input = verificationSchema.parse(await request.json());
    return successResponse(await verifyStudentFeeCheckout(input));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
