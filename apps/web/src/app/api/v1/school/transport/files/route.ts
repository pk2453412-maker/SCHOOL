import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { uploadPrivateTransportFile } from "@/server/operations/transport-ops-extended.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse({ asset: await uploadPrivateTransportFile(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
