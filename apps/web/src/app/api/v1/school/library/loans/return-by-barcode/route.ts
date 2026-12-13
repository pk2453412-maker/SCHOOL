import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { returnLibraryCopyByBarcode } from "@/server/library/library.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse(await returnLibraryCopyByBarcode(await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
