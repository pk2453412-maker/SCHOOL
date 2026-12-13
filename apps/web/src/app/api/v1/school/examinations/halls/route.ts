import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { configureExaminationRoom } from "@/server/examinations/exams-setup-schedule.service";
import { listSchedulesRoomsAndInvigilators } from "@/server/examinations/examinations-queries.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listSchedulesRoomsAndInvigilators();
    return successResponse({ rooms: data.rooms, classrooms: data.classrooms });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const room = await configureExaminationRoom(await req.json());
    return successResponse({ room }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
