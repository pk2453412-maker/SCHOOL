import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { reverseVerifiedPayment } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const reverseSchema = z.object({
  reason: z.string().trim().min(5).max(400),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = reverseSchema.parse(await req.json());
    const result = await reverseVerifiedPayment(id, body.reason);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
