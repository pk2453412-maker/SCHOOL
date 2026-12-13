import type { MobileWorkspaceRole } from "@arclivo/api-client";

export function homeRouteForRole(role: MobileWorkspaceRole | null): string {
  switch (role) {
    case "STUDENT":
      return "/(student)";
    case "PARENT":
      return "/(parent)";
    case "TEACHER":
      return "/(teacher)";
    case "EMPLOYEE":
      return "/(employee)";
    case "ADMIN":
      return "/(admin)";
    default:
      return "/(workspace)/select";
  }
}
