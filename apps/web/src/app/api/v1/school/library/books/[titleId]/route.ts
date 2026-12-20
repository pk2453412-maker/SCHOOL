import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getLibraryBookDetail, updateLibraryBook } from "@/server/library/library-phase2.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ titleId: string }> }) {
  try {
    const { titleId } = await context.params;
    return successResponse({ book: await getLibraryBookDetail(titleId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ titleId: string }> }) {
  try {
    const { titleId } = await context.params;
    return successResponse({ book: await updateLibraryBook(titleId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
