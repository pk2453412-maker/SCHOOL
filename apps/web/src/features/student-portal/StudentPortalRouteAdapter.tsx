"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { StudentPortalShell } from "./StudentPortalShell";
import type { StudentShellContext } from "./student-portal-config";

export function StudentPortalRouteAdapter({
  schoolName,
  schoolLogoUrl,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  studentContext,
  children,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  unreadNotificationCount: number;
  studentContext: StudentShellContext | null;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/portal/student";
  return (
    <StudentPortalShell
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      userEmail={userEmail}
      userFullName={userFullName}
      userInitials={userInitials}
      unreadNotificationCount={unreadNotificationCount}
      studentContext={studentContext}
      currentPath={pathname}
    >
      {children}
    </StudentPortalShell>
  );
}
