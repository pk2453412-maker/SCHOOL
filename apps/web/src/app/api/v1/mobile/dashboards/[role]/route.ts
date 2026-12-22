import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  getMobileAcademicCoordinatorDashboard,
  getMobileAdminDashboard,
  getMobileEmployeeDashboard,
  getMobileParentDashboard,
  getMobilePrincipalDashboard,
  getMobileReceptionistDashboard,
  getMobileStudentDashboard,
  getMobileTeacherDashboard,
  getMobileTransportManagerDashboard,
  getMobileVicePrincipalDashboard,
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
      case "vice-principal":
        return successResponse(await getMobileVicePrincipalDashboard());
      case "academic-coordinator":
        return successResponse(await getMobileAcademicCoordinatorDashboard());
      case "receptionist":
        return successResponse(await getMobileReceptionistDashboard());
      case "transport-manager":
        return successResponse(await getMobileTransportManagerDashboard());
      default:
        return errorResponse("NOT_FOUND", "Unknown mobile dashboard workspace.", 404);
    }
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
