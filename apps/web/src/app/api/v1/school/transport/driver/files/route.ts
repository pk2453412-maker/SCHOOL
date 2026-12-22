import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { uploadDriverPrivateFile } from "@/server/operations/driver-extended.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse({ asset: await uploadDriverPrivateFile(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
