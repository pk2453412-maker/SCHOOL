"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LibrarianPortalShell } from "./LibrarianPortalShell";

export function LibrarianPortalRouteAdapter({
  schoolName,
  schoolLogoUrl,
  branchName,
  sessionName,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  children,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  branchName: string | null;
  sessionName: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  unreadNotificationCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/portal/library";
  return (
    <LibrarianPortalShell
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      branchName={branchName}
      sessionName={sessionName}
      userEmail={userEmail}
      userFullName={userFullName}
      userInitials={userInitials}
      unreadNotificationCount={unreadNotificationCount}
      currentPath={pathname}
    >
      {children}
    </LibrarianPortalShell>
  );
}
