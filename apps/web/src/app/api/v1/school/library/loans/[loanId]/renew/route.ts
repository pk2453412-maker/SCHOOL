import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { renewLibraryLoan } from "@/server/library/library.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ loanId: string }> },
) {
  try {
    const { loanId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const { expectedDueAt } = z.object({ expectedDueAt: z.iso.datetime().optional() }).parse(body);
    return successResponse({ loan: await renewLibraryLoan(loanId, expectedDueAt) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
