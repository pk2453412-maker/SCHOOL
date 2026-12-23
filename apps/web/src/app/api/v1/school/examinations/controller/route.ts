import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createOrUpdateControllerWorkspace,
  getExamControllerWorkspace,
} from "@/server/examinations/controller-workspace.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await getExamControllerWorkspace({
      examinationId: sp.get("examinationId") ?? undefined,
      kind: sp.get("kind") ?? undefined,
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await createOrUpdateControllerWorkspace(body);
    return successResponse(res, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await createOrUpdateControllerWorkspace(body);
    return successResponse(res);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
