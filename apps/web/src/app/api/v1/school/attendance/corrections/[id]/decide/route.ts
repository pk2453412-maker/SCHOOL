import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { decideAttendanceCorrectionRequest } from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as { action: "APPROVE" | "REJECT"; reviewNotes?: string };
    const updated = await decideAttendanceCorrectionRequest(id, body);
    return successResponse({ request: updated });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
