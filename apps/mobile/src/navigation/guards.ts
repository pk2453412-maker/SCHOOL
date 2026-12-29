import React from "react";
import { Redirect } from "expo-router";
import { isPureVicePrincipalRole, isVicePrincipalAuthorized } from "@/features/vice-principal/vp-api";
import {
  isAcademicCoordinatorAuthorized,
  isPureAcademicCoordinatorRole,
} from "@/features/coordinator/coordinator-api";
import {
  isPureReceptionistRole,
  isReceptionistAuthorized,
} from "@/features/receptionist/receptionist-api";
import {
  isPureTransportManagerRole,
  isTransportManagerAuthorized,
} from "@/features/transport-manager/transport-api";
import {
  homeRouteForRole,
  isAccountantBootstrap,
  isHrBootstrap,
  canUseLibraryDesk,
  isPrincipalNavigationProfile,
} from "@/features/workspace/role-routes";
import { useAuthStore } from "@/stores/auth.store";
import {
  getFallbackRouteForUnauthenticated,
  isRouteAuthorizedForSession,
  type ProtectedRouteGroup,
} from "./route-policy";

export { getFallbackRouteForUnauthenticated, isRouteAuthorizedForSession, type ProtectedRouteGroup };

export function WorkspaceRouteGuard({
  group,
  children,
}: {
  group: ProtectedRouteGroup;
  children: React.ReactNode;
}) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const selectedSchool = useAuthStore((s) => s.selectedSchool);

  if (!accessToken || !bootstrap) {
    return React.createElement(Redirect, {
      href: selectedSchool ? "/(auth)/login" : "/(auth)/school-select",
    });
  }

  if (group === "PRINCIPAL") {
    const allowed =
      bootstrap.workspaces.availableRoles.includes("ADMIN") &&
      isPrincipalNavigationProfile(bootstrap) &&
      !isPureVicePrincipalRole(bootstrap) &&
      !isPureAcademicCoordinatorRole(bootstrap) &&
      !isPureReceptionistRole(bootstrap) &&
      !isPureTransportManagerRole(bootstrap);
    if (!allowed) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "LEADERSHIP") {
    if (!bootstrap.workspaces.availableRoles.includes("ADMIN")) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "ADMIN") {
    if (
      !bootstrap.workspaces.availableRoles.includes("ADMIN") ||
      isPrincipalNavigationProfile(bootstrap) ||
      isPureVicePrincipalRole(bootstrap) ||
      isPureAcademicCoordinatorRole(bootstrap) ||
      isPureReceptionistRole(bootstrap) ||
      isPureTransportManagerRole(bootstrap)
    ) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "LIBRARIAN") {
    if (!canUseLibraryDesk(bootstrap)) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "ACCOUNTANT") {
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    const allowed =
      bootstrap.workspaces.availableRoles.includes("ADMIN") &&
      (isAccountantBootstrap(bootstrap) ||
        perms.has("school.finance.dashboard.view") ||
        perms.has("school.fees.collect") ||
        perms.has("fees.collect") ||
        perms.has("school.finance.expenses.view"));
    if (!allowed) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "HR") {
    const perms = new Set(bootstrap.capabilities.permissions ?? []);
    const allowed =
      (bootstrap.workspaces.availableRoles.includes("ADMIN") ||
        bootstrap.workspaces.availableRoles.includes("EMPLOYEE")) &&
      (isHrBootstrap(bootstrap) ||
        perms.has("hr.view") ||
        perms.has("hr.reports.view") ||
        perms.has("hr.onboarding.manage") ||
        perms.has("hr.recruitment.view") ||
        perms.has("employees.view") ||
        perms.has("school.employees.view"));
    if (!allowed) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "OWNER") {
    const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
    const roleNames = new Set((bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()));
    const allowed =
      bootstrap.workspaces.availableRoles.includes("ADMIN") &&
      (roleKeys.has("SCHOOL_OWNER") ||
        roleKeys.has("OWNER") ||
        roleNames.has("SCHOOL OWNER") ||
        roleKeys.has("SCHOOL_ADMIN") ||
        roleNames.has("SCHOOL ADMIN"));
    if (!allowed) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "BRANCH") {
    const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
    const roleNames = new Set((bootstrap.capabilities?.planVersion ? [] : bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()));
    const allowed =
      bootstrap.workspaces.availableRoles.includes("ADMIN") &&
      (roleKeys.has("BRANCH_ADMIN") ||
        roleNames.has("BRANCH ADMIN") ||
        roleKeys.has("SCHOOL_OWNER") ||
        roleNames.has("SCHOOL OWNER") ||
        roleKeys.has("SCHOOL_ADMIN") ||
        roleNames.has("SCHOOL ADMIN"));
    if (!allowed) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "VICE_PRINCIPAL") {
    if (!isVicePrincipalAuthorized(bootstrap)) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "ACADEMIC_COORDINATOR") {
    if (!isAcademicCoordinatorAuthorized(bootstrap)) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "RECEPTIONIST") {
    if (!isReceptionistAuthorized(bootstrap)) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "TRANSPORT_MANAGER") {
    if (!isTransportManagerAuthorized(bootstrap)) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "ROLES") {
    if (
      !bootstrap.workspaces.availableRoles.includes("ADMIN") &&
      !bootstrap.workspaces.availableRoles.includes("EMPLOYEE")
    ) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group !== "SHARED" && group !== "WORKSPACE") {
    const allowed = bootstrap.workspaces.availableRoles.includes(group);
    if (!allowed) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  }

  return React.createElement(React.Fragment, null, children);
}
