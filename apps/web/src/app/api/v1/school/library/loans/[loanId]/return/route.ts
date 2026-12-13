import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { returnLibraryLoan } from "@/server/library/library.service";

export async function POST(request: NextRequest, context: { params: Promise<{ loanId: string }> }) {
  try {
    const { loanId } = await context.params;
    return successResponse(await returnLibraryLoan(loanId, await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
