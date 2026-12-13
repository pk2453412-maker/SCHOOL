import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { decideExpenseApproval, payApprovedExpense } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const expenseActionSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT", "REQUEST_CHANGES", "PAY"]),
  reason: z.string().trim().max(400).optional(),
  bankAccountId: z.string().uuid().nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = expenseActionSchema.parse(await req.json());
    if (body.decision === "PAY") {
      const expense = await payApprovedExpense(id, body.bankAccountId);
      return successResponse({ expense });
    }
    const expense = await decideExpenseApproval(id, {
      decision: body.decision,
      reason: body.reason,
    });
    return successResponse({ expense });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
