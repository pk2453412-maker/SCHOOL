import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getVerifiedGuardianTeachersAndThreads,
  sendVerifiedGuardianTeacherMessage,
} from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getVerifiedGuardianTeachersAndThreads(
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
      await sendVerifiedGuardianTeacherMessage(await request.json()),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
