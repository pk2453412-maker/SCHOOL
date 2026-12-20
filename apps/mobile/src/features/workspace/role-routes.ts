import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";

export function isPrincipalNavigationProfile(
  bootstrap?: MobileBootstrapPayload | null,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );

  const isExecutiveOrDeptAdmin =
    roleKeys.has("SCHOOL_OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleKeys.has("ACCOUNTANT") ||
    roleKeys.has("HR_MANAGER") ||
    roleKeys.has("ADMISSION_MANAGER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleNames.has("ACCOUNTANT") ||
    roleNames.has("HR MANAGER");

  if (isExecutiveOrDeptAdmin) return false;

  return (
    roleKeys.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleKeys.has("ACADEMIC_COORDINATOR") ||
    roleKeys.has("EXAMINATION_CONTROLLER") ||
    roleNames.has("PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleNames.has("ACADEMIC COORDINATOR") ||
    roleNames.has("EXAMINATION CONTROLLER")
  );
}

export function isLibrarianBootstrap(
  bootstrap?: MobileBootstrapPayload | null,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((key) => key.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((name) => name.trim().toUpperCase()),
  );
  return roleKeys.has("LIBRARIAN") || roleNames.has("LIBRARIAN");
}

export function homeRouteForRole(
  role: MobileWorkspaceRole | null,
  bootstrap?: MobileBootstrapPayload | null,
): string {
  switch (role) {
    case "STUDENT":
      return "/(student)";
    case "PARENT":
      return "/(parent)";
    case "TEACHER":
      return "/(teacher)";
    case "EMPLOYEE":
      return isLibrarianBootstrap(bootstrap) ? "/(librarian)" : "/(employee)";
    case "ADMIN":
      return isPrincipalNavigationProfile(bootstrap) ? "/(principal)" : "/(admin)";
    default:
      return "/(workspace)/select";
  }
}
