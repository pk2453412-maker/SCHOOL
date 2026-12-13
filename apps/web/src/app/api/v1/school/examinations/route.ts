import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createExamination,
  listExaminations,
} from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const examinations = await listExaminations({
      branchId: sp.get("branchId") ?? undefined,
      academicSessionId: sp.get("academicSessionId") ?? undefined,
      status: sp.get("status") ?? undefined,
    });
    return successResponse({ examinations });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const examination = await createExamination(body);
    return successResponse({ examination }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
