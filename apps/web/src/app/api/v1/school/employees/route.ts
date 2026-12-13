import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listEmployeesDirectory, registerEmployeeWizard } from "@/server/hrms/hrms-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const data = await listEmployeesDirectory({
      search: sp.get("search") || undefined,
      branchId: sp.get("branchId") || undefined,
      departmentId: sp.get("departmentId") || undefined,
      designationId: sp.get("designationId") || undefined,
      categoryKey: sp.get("categoryKey") || undefined,
      employmentType: sp.get("employmentType") || undefined,
      status: sp.get("status") || undefined,
      isTeacherOnly: sp.get("isTeacher") === "true",
      page: Number(sp.get("page") ?? 0),
      pageSize: Number(sp.get("pageSize") ?? 25),
      sortBy: sp.get("sortBy") || undefined,
      sortDir: sp.get("sortDir") === "desc" ? "desc" : "asc",
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await registerEmployeeWizard(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
