"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ParentPortalShell } from "./ParentPortalShell";
import type { ParentShellContext } from "./parent-portal-config";

export function ParentPortalRouteAdapter({
  schoolId,
  schoolName,
  schoolLogoUrl,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  parentContext,
  children,
}: {
  schoolId: string;
  schoolName: string;
  schoolLogoUrl: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  unreadNotificationCount: number;
  parentContext: ParentShellContext | null;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/portal/parent";
  return (
    <ParentPortalShell
      schoolId={schoolId}
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      userEmail={userEmail}
      userFullName={userFullName}
      userInitials={userInitials}
      unreadNotificationCount={unreadNotificationCount}
      parentContext={parentContext}
      currentPath={pathname}
    >
      {children}
    </ParentPortalShell>
  );
}
