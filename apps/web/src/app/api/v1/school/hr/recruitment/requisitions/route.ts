import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createRecruitmentRequisition, listRequisitionsAndOpenings } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listRequisitionsAndOpenings();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createRecruitmentRequisition(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
