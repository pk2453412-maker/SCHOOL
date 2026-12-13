import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createDigitalClassroom, listDigitalClassrooms } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const classrooms = await listDigitalClassrooms({
      academicSessionId: sp.get("academicSessionId") ?? undefined,
      branchId: sp.get("branchId") ?? undefined,
    });
    return successResponse({ classrooms });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const classroom = await createDigitalClassroom(body);
    return successResponse({ classroom }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
