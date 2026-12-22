import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getHostelWorkspace,
  createHostelWorkspaceRecord,
  updateHostelWorkspaceRecord,
} from "@/server/operations/hostel-workspace.service";
export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getHostelWorkspace(Object.fromEntries(request.nextUrl.searchParams)),
    );
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
export async function POST(request: NextRequest) {
  try {
    return successResponse(await createHostelWorkspaceRecord(await request.json()), 201);
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
export async function PATCH(request: NextRequest) {
  try {
    return successResponse(await updateHostelWorkspaceRecord(await request.json()));
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
