import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { previewOrCommitLibraryCsvImport } from "@/server/library/library-phase2.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse(await previewOrCommitLibraryCsvImport(await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
