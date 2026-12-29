import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { decideLeaveApplication } from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getTeacherClassTeacherOverview,
  saveClassTeacherReportCardRemark,
} from "@/server/workspace/teacher-portal.service";
import { WorkspaceError } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

const leaveDecisionSchema = z
  .object({
    applicationId: z.string().uuid(),
    action: z.enum(["APPROVE", "REJECT", "REQUEST_CHANGES"]),
    comments: z.string().trim().max(400).optional(),
  })
  .strict();

export async function GET() {
  try {
    return successResponse(await getTeacherClassTeacherOverview());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(
      await saveClassTeacherReportCardRemark(await request.json()),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const input = leaveDecisionSchema.parse(await request.json());
    if (
      (input.action === "REJECT" || input.action === "REQUEST_CHANGES") &&
      (!input.comments || input.comments.trim().length < 3)
    ) {
      throw new WorkspaceError(
        "Provide a clear explanation (at least 3 characters) when rejecting or requesting changes.",
        400,
        "REASON_REQUIRED",
      );
    }
    return successResponse(
      await decideLeaveApplication(input.applicationId, {
        action: input.action,
        comments: input.comments,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
