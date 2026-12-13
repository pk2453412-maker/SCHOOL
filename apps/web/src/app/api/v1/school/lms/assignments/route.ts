import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createAssignmentOrHomework, listAssignments } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const assignmentType = req.nextUrl.searchParams.get("assignmentType") ?? undefined;
    const assignments = await listAssignments({ assignmentType });
    return successResponse({ assignments });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const assignment = await createAssignmentOrHomework(body);
    return successResponse({ assignment }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
