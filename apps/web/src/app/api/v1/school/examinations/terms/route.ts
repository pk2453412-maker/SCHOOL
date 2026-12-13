import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createAcademicTerm, listAcademicTerms } from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const terms = await listAcademicTerms({
      academicSessionId: req.nextUrl.searchParams.get("academicSessionId") ?? undefined,
    });
    return successResponse({ terms });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const term = await createAcademicTerm(await req.json());
    return successResponse({ term }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
