import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createManualCandidate, listCandidatesPipeline } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const data = await listCandidatesPipeline({
      requisitionId: sp.get("requisitionId") || undefined,
      stage: sp.get("stage") || undefined,
      search: sp.get("search") || undefined,
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createManualCandidate(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
