import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { reconcileStudentDailyAndPeriod } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      branchId: string;
      academicSessionId: string;
      academicClassId: string;
      sectionId?: string | null;
      attendanceDate: string;
    };
    const result = await reconcileStudentDailyAndPeriod(body);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
