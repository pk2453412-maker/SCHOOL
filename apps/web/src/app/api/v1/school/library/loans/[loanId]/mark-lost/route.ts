import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { markLibraryLoanLost } from "@/server/library/library-phase2.service";

export async function POST(request: NextRequest, context: { params: Promise<{ loanId: string }> }) {
  try {
    const { loanId } = await context.params;
    const body = await request.json().catch(() => ({}));
    return successResponse(await markLibraryLoanLost(loanId, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
