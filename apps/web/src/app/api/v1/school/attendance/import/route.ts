import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { stageAndCommitAttendanceImport } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      scope: "STUDENT_DAILY" | "EMPLOYEE_DAILY";
      branchId: string;
      academicSessionId?: string | null;
      fileName: string;
      format: "csv" | "xlsx";
      base64Content: string;
      dryRun?: boolean;
    };
    const result = await stageAndCommitAttendanceImport(body);
    return successResponse(result, body.dryRun ? 200 : 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
