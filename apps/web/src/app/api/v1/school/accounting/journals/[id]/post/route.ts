import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { postAccountingJournal } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const journal = await postAccountingJournal(id);
    return successResponse({ journal });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
