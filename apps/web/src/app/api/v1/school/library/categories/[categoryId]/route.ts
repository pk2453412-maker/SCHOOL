import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateLibraryCategory } from "@/server/library/library-phase2.service";

export async function PATCH(request: NextRequest, context: { params: Promise<{ categoryId: string }> }) {
  try {
    const { categoryId } = await context.params;
    return successResponse({ category: await updateLibraryCategory(categoryId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
