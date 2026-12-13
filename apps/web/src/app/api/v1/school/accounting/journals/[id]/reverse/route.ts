import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { reverseAccountingJournal } from "@/server/finance/accounting.service";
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
    const reversal = await reverseAccountingJournal(id, body.reason);
    return successResponse({ reversal });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
