import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { assignInvigilator } from "@/server/examinations/exams-setup-schedule.service";
import { listSchedulesRoomsAndInvigilators } from "@/server/examinations/examinations-queries.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listSchedulesRoomsAndInvigilators();
    return successResponse({ invigilators: data.invigilators, employees: data.employees, schedules: data.schedules });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const assignment = await assignInvigilator(await req.json());
    return successResponse({ assignment }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
