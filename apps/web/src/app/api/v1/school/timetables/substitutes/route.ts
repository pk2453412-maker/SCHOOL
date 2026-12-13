import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listSubstituteRecommendationsForSlot } from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    return successResponse(
      await listSubstituteRecommendationsForSlot({
        versionId: sp.get("versionId") ?? "",
        baseEntryId: sp.get("baseEntryId") ?? "",
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
