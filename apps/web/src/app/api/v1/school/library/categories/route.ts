import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createLibraryCategory, listLibraryCategories } from "@/server/library/library.service";

export async function GET() {
  try {
    return successResponse({ categories: await listLibraryCategories() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ category: await createLibraryCategory(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
