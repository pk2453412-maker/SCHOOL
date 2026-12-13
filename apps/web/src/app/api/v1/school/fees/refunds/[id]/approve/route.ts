import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { decideRefundApproval } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const refundDecisionSchema = z.object({
  action: z.enum(["APPROVE", "COMPLETE", "REJECT"]),
  providerReference: z.string().trim().max(120).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = refundDecisionSchema.parse(await req.json());
    const refund = await decideRefundApproval(id, body.action, body.providerReference);
    return successResponse({ refund });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
