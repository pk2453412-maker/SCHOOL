import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { publishExaminationScheduleVersion } from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const version = await publishExaminationScheduleVersion(
      id,
      typeof body?.scheduleVersionId === "string" ? body.scheduleVersionId : undefined,
    );
    return successResponse({ scheduleVersion: version });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
