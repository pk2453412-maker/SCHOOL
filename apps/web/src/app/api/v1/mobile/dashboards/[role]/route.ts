import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  getMobileAdminDashboard,
  getMobileEmployeeDashboard,
  getMobileParentDashboard,
  getMobilePrincipalDashboard,
  getMobileStudentDashboard,
  getMobileTeacherDashboard,
} from "@/server/mobile/mobile-dashboards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ role: string }> },
) {
  try {
    const { role } = await context.params;
    const normalized = role.toLowerCase();
    switch (normalized) {
      case "student":
        return successResponse(await getMobileStudentDashboard());
      case "parent":
        return successResponse(
          await getMobileParentDashboard(
            request.nextUrl.searchParams.get("studentId") ?? undefined,
          ),
        );
      case "teacher":
        return successResponse(await getMobileTeacherDashboard());
      case "employee":
        return successResponse(await getMobileEmployeeDashboard());
      case "admin":
        return successResponse(await getMobileAdminDashboard());
      case "principal":
        return successResponse(await getMobilePrincipalDashboard());
      default:
        return errorResponse("NOT_FOUND", "Unknown mobile dashboard workspace.", 404);
    }
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
