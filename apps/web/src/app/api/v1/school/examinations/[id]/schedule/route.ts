import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  autoGenerateExaminationSchedule,
  saveExaminationScheduleDraft,
} from "@/server/examinations/exams-setup-schedule.service";
import { listSchedulesRoomsAndInvigilators } from "@/server/examinations/examinations-queries.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const data = await listSchedulesRoomsAndInvigilators(id);
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    if (body && typeof body === "object" && body.autoSolve === true) {
      const outcome = await autoGenerateExaminationSchedule(id, body.solverInput);
      return successResponse({ solverOutcome: outcome });
    }
    const result = await saveExaminationScheduleDraft(id, body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
