import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { processSandboxFeePaymentSimulation } from "@/server/finance/gateway.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const sandboxSchema = z
  .object({
    orderId: z.string().uuid(),
    outcome: z.enum(["SUCCEED", "FAIL", "PENDING"]),
  })
  .strict();

export async function POST(req: NextRequest) {
  try {
    const input = sandboxSchema.parse(await req.json());
    return successResponse(await processSandboxFeePaymentSimulation(input));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
