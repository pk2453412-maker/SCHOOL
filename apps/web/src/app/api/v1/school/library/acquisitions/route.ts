import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listAcquisitionHistory, receiveAcquisitionBatch } from "@/server/library/library-phase2.service";

export async function GET(request: NextRequest) {
  try {
    const libraryId = request.nextUrl.searchParams.get("libraryId") || undefined;
    return successResponse({ acquisitions: await listAcquisitionHistory(libraryId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await receiveAcquisitionBatch(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
