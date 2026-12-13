import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { saveLibraryPolicy } from "@/server/library/library.service";

export async function PUT(request: NextRequest) {
  try {
    return successResponse({ policy: await saveLibraryPolicy(await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
