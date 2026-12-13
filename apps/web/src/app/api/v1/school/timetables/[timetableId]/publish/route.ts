import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  publishTimetableVersion,
  submitOrApproveTimetableVersion,
} from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ timetableId: string }> }) {
  try {
    const { timetableId } = await context.params;
    const body = (await request.json()) as {
      action?: "SUBMIT" | "APPROVE" | "PUBLISH";
      versionId: string;
      notes?: string;
    };
    if (body.action === "SUBMIT") {
      return successResponse(await submitOrApproveTimetableVersion(timetableId, body.versionId, "IN_REVIEW"));
    }
    if (body.action === "APPROVE") {
      return successResponse(await submitOrApproveTimetableVersion(timetableId, body.versionId, "APPROVED"));
    }
    return successResponse(await publishTimetableVersion(timetableId, body.versionId, body.notes), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
