import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { issueLibraryLoan } from "@/server/library/library.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse(await issueLibraryLoan(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
