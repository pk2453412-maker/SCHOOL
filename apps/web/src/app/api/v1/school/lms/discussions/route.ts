import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createDiscussionThreadOrReply, listDiscussionThreads } from "@/server/lms/lms-operations.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const classroomId = req.nextUrl.searchParams.get("classroomId") ?? undefined;
    const discussions = await listDiscussionThreads(classroomId);
    return successResponse({ discussions });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const discussion = await createDiscussionThreadOrReply(body);
    return successResponse({ discussion }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
