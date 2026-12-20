import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listLibraryFinesSummary } from "@/server/library/library-phase2.service";

export async function GET(request: NextRequest) {
  try {
    const libraryId = request.nextUrl.searchParams.get("libraryId") || undefined;
    return successResponse(await listLibraryFinesSummary(libraryId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
