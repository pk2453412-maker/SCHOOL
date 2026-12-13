import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createSyllabus, listSyllabuses } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sessionId = req.nextUrl.searchParams.get("academicSessionId") ?? undefined;
    const syllabuses = await listSyllabuses(sessionId);
    return successResponse({ syllabuses });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const syllabus = await createSyllabus(body);
    return successResponse({ syllabus }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
