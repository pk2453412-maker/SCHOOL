import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const data = await listEmployeesDirectory({
      search: sp.get("search") || undefined,
      branchId: sp.get("branchId") || undefined,
      departmentId: sp.get("departmentId") || undefined,
      status: sp.get("status") || undefined,
      isTeacherOnly: true,
      page: Number(sp.get("page") ?? 0),
      pageSize: Number(sp.get("pageSize") ?? 25),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
