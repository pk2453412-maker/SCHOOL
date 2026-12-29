"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { TeacherShellContext } from "./teacher-portal-config";
import { TeacherPortalShell } from "./TeacherPortalShell";

export function TeacherPortalRouteAdapter({
  schoolName,
  schoolLogoUrl,
  branchName,
  sessionName,
  userEmail,
  userFullName,
  userInitials,
  unreadNotificationCount,
  teacherContext = null,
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
  teacherContext?: TeacherShellContext | null;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/portal/teacher";
  return (
    <TeacherPortalShell
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      branchName={branchName}
      sessionName={sessionName}
      userEmail={userEmail}
      userFullName={userFullName}
      userInitials={userInitials}
      unreadNotificationCount={unreadNotificationCount}
      teacherContext={teacherContext}
      currentPath={pathname}
    >
      {children}
    </TeacherPortalShell>
  );
}
