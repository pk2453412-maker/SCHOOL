import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { lookupLibraryCopyByCode } from "@/server/library/library-phase2.service";

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code") ?? "";
    return successResponse(await lookupLibraryCopyByCode(code));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
