import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { copyAcademicSessionConfiguration } from "@/server/academics/academics-structure.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    return successResponse(await copyAcademicSessionConfiguration(await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
