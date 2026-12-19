import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { reserveOwnStudentLibraryBook } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const reservation = await reserveOwnStudentLibraryBook(body);
    return successResponse({ reservation }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
