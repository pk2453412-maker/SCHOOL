import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { findLibraryCandidates } from "@/server/library/library.service";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await findLibraryCandidates(Object.fromEntries(request.nextUrl.searchParams)),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
