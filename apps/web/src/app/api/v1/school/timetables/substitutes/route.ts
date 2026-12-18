import { type NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import { listSubstituteRecommendationsForSlot } from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

const substituteQuerySchema = z.object({
  versionId: z.string().uuid("Valid timetable versionId is required."),
  baseEntryId: z.string().uuid("Valid timetable baseEntryId is required."),
});

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const parsed = substituteQuerySchema.safeParse({
      versionId: sp.get("versionId") ?? "",
      baseEntryId: sp.get("baseEntryId") ?? "",
    });
    if (!parsed.success) {
      return errorResponse(
        "INVALID_INPUT",
        parsed.error.issues[0]?.message ?? "versionId and baseEntryId must be valid UUIDs.",
        400,
      );
    }
    return successResponse(
      await listSubstituteRecommendationsForSlot({
        versionId: parsed.data.versionId,
        baseEntryId: parsed.data.baseEntryId,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
