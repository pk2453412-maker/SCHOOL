import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getLibraryLocationsSummary } from "@/server/library/library-phase2.service";

export async function GET(request: NextRequest) {
  try {
    const libraryId = request.nextUrl.searchParams.get("libraryId") || undefined;
    return successResponse({ locations: await getLibraryLocationsSummary(libraryId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
