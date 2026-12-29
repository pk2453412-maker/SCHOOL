import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import {
  resolveNormalizedRoleKeys,
  TARGET_12_ROLE_REGISTRY,
  type PhaseTargetRoleKey,
} from "@/features/workspace/role-registry";

export function isPrincipalNavigationProfile(
  bootstrap?: MobileBootstrapPayload | null,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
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
    roleKeys.has("EXAM_CONTROLLER") ||
    roleNames.has("PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleNames.has("ACADEMIC COORDINATOR") ||
    roleNames.has("EXAMINATION CONTROLLER") ||
    roleNames.has("EXAM CONTROLLER")
  );
}

export function resolveDedicatedShellRoute(
  role: MobileWorkspaceRole,
  bootstrap?: MobileBootstrapPayload | null,
): string | null {
  if (!bootstrap) return null;
  const matched = resolveNormalizedRoleKeys(bootstrap);
  if (matched.length === 0) return null;

  const set = new Set<PhaseTargetRoleKey>(matched);

  // Preserve higher-precedence multi-role defaults
  if (role === "ADMIN") {
    if (set.has("SCHOOL_ADMIN")) return null; // keeps existing /(admin) landing
    if (set.has("SCHOOL_OWNER")) return TARGET_12_ROLE_REGISTRY.SCHOOL_OWNER.landingRoute;
    if (set.has("BRANCH_ADMIN")) return TARGET_12_ROLE_REGISTRY.BRANCH_ADMIN.landingRoute;
    if (set.has("PRINCIPAL")) return null; // keeps existing /(principal) landing
    if (set.has("VICE_PRINCIPAL")) return TARGET_12_ROLE_REGISTRY.VICE_PRINCIPAL.landingRoute;
    if (set.has("ACADEMIC_COORDINATOR")) {
      return TARGET_12_ROLE_REGISTRY.ACADEMIC_COORDINATOR.landingRoute;
    }
    if (set.has("EXAMINATION_CONTROLLER")) {
      return TARGET_12_ROLE_REGISTRY.EXAMINATION_CONTROLLER.landingRoute;
    }
    if (set.has("RECEPTIONIST")) return TARGET_12_ROLE_REGISTRY.RECEPTIONIST.landingRoute;
    if (set.has("TRANSPORT_MANAGER")) return TARGET_12_ROLE_REGISTRY.TRANSPORT_MANAGER.landingRoute;
    return null;
  }

  if (role === "EMPLOYEE") {
    if (set.has("TRANSPORT_MANAGER")) return TARGET_12_ROLE_REGISTRY.TRANSPORT_MANAGER.landingRoute;
    if (set.has("TRANSPORT_DRIVER")) return TARGET_12_ROLE_REGISTRY.TRANSPORT_DRIVER.landingRoute;
    if (set.has("HOSTEL_WARDEN")) return TARGET_12_ROLE_REGISTRY.HOSTEL_WARDEN.landingRoute;
    if (set.has("INVENTORY_MANAGER")) return TARGET_12_ROLE_REGISTRY.INVENTORY_MANAGER.landingRoute;
    if (set.has("RECEPTIONIST")) return TARGET_12_ROLE_REGISTRY.RECEPTIONIST.landingRoute;
    return null;
  }

  return null;
}

export function canUseLibraryDesk(bootstrap?:MobileBootstrapPayload|null):boolean {
  if (!bootstrap) return false;
  if (!bootstrap.capabilities?.planVersion) return isLibrarianBootstrap(bootstrap);
  return bootstrap.workspaces.availableRoles.some(role=>role==="EMPLOYEE"||role==="TEACHER")
    && bootstrap.capabilities.enabledFeatures.includes("library") && bootstrap.capabilities.permissions.includes("library.view");
}

export function isLibrarianBootstrap(
  bootstrap?: MobileBootstrapPayload | null,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((key) => key.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((name) => name.trim().toUpperCase()),
  );
  if(bootstrap.capabilities?.planVersion) return roleKeys.has("LIBRARIAN") && canUseLibraryDesk(bootstrap);
  return roleKeys.has("LIBRARIAN") || roleNames.has("LIBRARIAN");
}

export function isAccountantBootstrap(
  bootstrap?: MobileBootstrapPayload | null,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  const isBroaderAdmin =
    roleKeys.has("SCHOOL_OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleKeys.has("HR_MANAGER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleNames.has("PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleNames.has("HR MANAGER");
  if (isBroaderAdmin) return false;
  return roleKeys.has("ACCOUNTANT") || roleNames.has("ACCOUNTANT");
}

export function isHrBootstrap(
  bootstrap?: MobileBootstrapPayload | null,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  const isBroaderExecutive =
    roleKeys.has("SCHOOL_OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleKeys.has("ACCOUNTANT") ||
    roleNames.has("SCHOOL OWNER") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleNames.has("PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleNames.has("ACCOUNTANT");
  if (isBroaderExecutive) return false;
  return (
    roleKeys.has("HR_MANAGER") ||
    roleKeys.has("HR") ||
    roleKeys.has("HR_ADMIN") ||
    roleKeys.has("HR_EXECUTIVE") ||
    roleKeys.has("HR_OFFICER") ||
    roleNames.has("HR MANAGER") ||
    roleNames.has("HR") ||
    roleNames.has("HR ADMIN") ||
    roleNames.has("HR EXECUTIVE") ||
    roleNames.has("HR OFFICER")
  );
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
    case "EMPLOYEE": {
      if (isLibrarianBootstrap(bootstrap)) return "/(librarian)";
      if (isHrBootstrap(bootstrap)) return "/(hr)";
      const shell = resolveDedicatedShellRoute("EMPLOYEE", bootstrap);
      if (shell) return shell;
      return "/(employee)";
    }
    case "ADMIN": {
      if (isAccountantBootstrap(bootstrap)) return "/(accountant)";
      if (isHrBootstrap(bootstrap)) return "/(hr)";
      const shell = resolveDedicatedShellRoute("ADMIN", bootstrap);
      if (shell) return shell;
      return isPrincipalNavigationProfile(bootstrap) ? "/(principal)" : "/(admin)";
    }
    default:
      return "/(workspace)/select";
  }
}
