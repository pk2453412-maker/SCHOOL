import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getLibraryReports } from "@/server/library/library-phase2.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const report = await getLibraryReports({
      libraryId: sp.get("libraryId") || undefined,
      fromDate: sp.get("fromDate") || undefined,
      toDate: sp.get("toDate") || undefined,
    });
    return successResponse({ report });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
