import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  decideLeaveApplication,
  submitVerifiedGuardianStudentLeaveApplication,
} from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianStudentLeaveOverview } from "@/server/workspace/self-service.service";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getVerifiedGuardianStudentLeaveOverview(
        request.nextUrl.searchParams.get("studentId"),
      ),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(
      await submitVerifiedGuardianStudentLeaveApplication(await request.json()),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      applicationId?: string;
      action?: "WITHDRAW" | "CANCEL";
      comments?: string;
    };
    if (!body.applicationId) {
      throw new Error("applicationId is required.");
    }
    return successResponse(
      await decideLeaveApplication(body.applicationId, {
        action: body.action === "WITHDRAW" ? "WITHDRAW" : "CANCEL",
        comments: body.comments,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
