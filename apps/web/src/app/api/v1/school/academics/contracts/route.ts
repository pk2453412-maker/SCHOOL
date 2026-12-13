import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  getAcademicFutureModuleContracts,
  previewGradeProgressionCandidates,
} from "@/server/academics/academics-faculty-calendar.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const sessionId = sp.get("academicSessionId");
    const contracts = getAcademicFutureModuleContracts();
    const progression = sessionId ? await previewGradeProgressionCandidates(sessionId) : null;
    return successResponse({ contracts, progression });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
