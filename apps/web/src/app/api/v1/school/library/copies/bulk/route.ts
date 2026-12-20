import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { bulkAddLibraryCopies } from "@/server/library/library-phase2.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse(await bulkAddLibraryCopies(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
