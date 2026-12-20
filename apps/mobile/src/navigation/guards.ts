import React from "react";
import { Redirect } from "expo-router";
import {
  homeRouteForRole,
  isLibrarianBootstrap,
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
      isPrincipalNavigationProfile(bootstrap);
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
      isPrincipalNavigationProfile(bootstrap)
    ) {
      return React.createElement(Redirect, {
        href: homeRouteForRole(activeRole, bootstrap) as never,
      });
    }
  } else if (group === "LIBRARIAN") {
    if (!bootstrap.workspaces.availableRoles.includes("EMPLOYEE") || !isLibrarianBootstrap(bootstrap)) {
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
