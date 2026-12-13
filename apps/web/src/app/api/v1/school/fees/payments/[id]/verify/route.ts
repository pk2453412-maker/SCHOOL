import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { verifyClaimedPayment } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const verifySchema = z.object({
  chequeStatus: z.enum(["DEPOSITED", "CLEARED", "RETURNED", "CANCELLED"]).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = verifySchema.parse(await req.json().catch(() => ({})));
    const result = await verifyClaimedPayment(id, body.chequeStatus);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
