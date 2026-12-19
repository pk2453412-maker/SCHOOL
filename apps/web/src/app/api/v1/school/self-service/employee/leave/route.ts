import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnEmployeeLeaveOverview } from "@/server/workspace/self-service.service";
import {
  decideLeaveApplication,
  submitOwnEmployeeLeaveApplication,
} from "@/server/attendance/leave.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getOwnEmployeeLeaveOverview());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const result = await submitOwnEmployeeLeaveApplication(await request.json());
    return successResponse(
      {
        application: {
          id: result.application.id,
          startDate: result.application.startDate.toISOString().slice(0, 10),
          endDate: result.application.endDate.toISOString().slice(0, 10),
          status: result.application.status,
          calculatedDaysHundredths: result.application.calculatedDaysHundredths,
        },
      },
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
