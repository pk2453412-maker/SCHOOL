import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createWalkInStudentAdmission } from "@/server/students/student-admissions.service";
import { listSchoolStudents } from "@/server/students/student-core.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const data = await listSchoolStudents({
      search: sp.get("search") || undefined,
      branchId: sp.get("branchId") || undefined,
      academicSessionId: sp.get("academicSessionId") || undefined,
      className: sp.get("className") || undefined,
      sectionName: sp.get("sectionName") || undefined,
      lifecycleStatus: sp.get("status") || undefined,
      admittedFrom: sp.get("admittedFrom") || undefined,
      admittedTo: sp.get("admittedTo") || undefined,
      sortBy: sp.get("sortBy") || "admissionDate",
      sortOrder: sp.get("sortOrder") || "desc",
      page: sp.get("page") ?? 0,
      pageSize: sp.get("pageSize") ?? 25,
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createWalkInStudentAdmission(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
