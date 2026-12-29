import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  deleteAssignmentDraft,
  transitionAssignmentLifecycle,
  updateAssignmentDraftOrSettings,
} from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const assignment = await transitionAssignmentLifecycle(id, body);
    return successResponse({ assignment });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const assignment = await updateAssignmentDraftOrSettings(id, body);
    return successResponse({ assignment });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const result = await deleteAssignmentDraft(id);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
