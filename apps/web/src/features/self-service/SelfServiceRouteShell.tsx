"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LibrarianPortalShell } from "@/features/librarian-portal/LibrarianPortalShell";
import type { TeacherShellContext } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherPortalShell } from "@/features/teacher-portal/TeacherPortalShell";
import { ParentPortalShell } from "@/features/parent-portal/ParentPortalShell";
import type { ParentShellContext } from "@/features/parent-portal/parent-portal-config";
import { StudentPortalShell } from "@/features/student-portal/StudentPortalShell";
import type { StudentShellContext } from "@/features/student-portal/student-portal-config";
import { SelfServicePortalShell } from "./SelfServicePortalShell";
import { PortalLocaleProvider } from "./PortalLocaleProvider";
import type { SelfServiceChromeWorkspace } from "./SelfServicePortalShell";

export function SelfServiceRouteShell({
  workspace,
  isStudentOnly = false,
  studentContext = null,
  isParentOnly = false,
  parentContext = null,
  isLibrarianOnly = false,
  isTeacherOnly = false,
  teacherContext = null,
  children,
}: {
  workspace: SelfServiceChromeWorkspace & { branding: { schoolName: string; logoUrl?: string | null } };
  isStudentOnly?: boolean;
  studentContext?: StudentShellContext | null;
  isParentOnly?: boolean;
  parentContext?: ParentShellContext | null;
  isLibrarianOnly?: boolean;
  isTeacherOnly?: boolean;
  teacherContext?: TeacherShellContext | null;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/portal/self-service";
  const match = pathname.match(/^\/portal\/(student|parent|teacher|employee)(?:\/|$)/);
  const kind = match?.[1]?.toUpperCase() as
    "STUDENT" | "PARENT" | "TEACHER" | "EMPLOYEE" | undefined;
  const isAccountPath = pathname.startsWith("/portal/account");
  const useStudentShell = kind === "STUDENT" || (isStudentOnly && (isAccountPath || pathname === "/portal/self-service"));
  const useParentShell =
    !useStudentShell &&
    (kind === "PARENT" || (isParentOnly && (isAccountPath || pathname === "/portal/self-service")));
  const useLibrarianShell =
    !useStudentShell &&
    !useParentShell &&
    isLibrarianOnly &&
    (kind === "EMPLOYEE" || isAccountPath || pathname === "/portal/self-service");
  const useTeacherShell =
    !useStudentShell &&
    !useParentShell &&
    !useLibrarianShell &&
    isTeacherOnly &&
    (kind === "EMPLOYEE" || isAccountPath || pathname === "/portal/self-service");

  return (
    <PortalLocaleProvider>
      {useStudentShell ? (
        <StudentPortalShell
          schoolName={workspace.branding.schoolName}
          schoolLogoUrl={workspace.branding.logoUrl ?? null}
          userEmail={workspace.user.email}
          userFullName={workspace.user.fullName}
          userInitials={workspace.user.initials}
          unreadNotificationCount={workspace.unreadNotificationCount}
          studentContext={studentContext}
          currentPath={pathname}
        >
          {children}
        </StudentPortalShell>
      ) : useParentShell ? (
        <ParentPortalShell
          schoolId={workspace.context.schoolId}
          schoolName={workspace.branding.schoolName}
          schoolLogoUrl={workspace.branding.logoUrl ?? null}
          userEmail={workspace.user.email}
          userFullName={workspace.user.fullName}
          userInitials={workspace.user.initials}
          unreadNotificationCount={workspace.unreadNotificationCount}
          parentContext={parentContext}
          currentPath={pathname}
        >
          {children}
        </ParentPortalShell>
      ) : useLibrarianShell ? (
        <LibrarianPortalShell
          schoolName={workspace.branding.schoolName}
          schoolLogoUrl={workspace.branding.logoUrl ?? null}
          branchName={workspace.currentBranch?.name ?? null}
          sessionName={workspace.currentSession?.name ?? null}
          userEmail={workspace.user.email}
          userFullName={workspace.user.fullName}
          userInitials={workspace.user.initials}
          unreadNotificationCount={workspace.unreadNotificationCount}
          currentPath={pathname}
        >
          {children}
        </LibrarianPortalShell>
      ) : useTeacherShell ? (
        <TeacherPortalShell
          schoolName={workspace.branding.schoolName}
          schoolLogoUrl={workspace.branding.logoUrl ?? null}
          branchName={workspace.currentBranch?.name ?? null}
          sessionName={workspace.currentSession?.name ?? null}
          userEmail={workspace.user.email}
          userFullName={workspace.user.fullName}
          userInitials={workspace.user.initials}
          unreadNotificationCount={workspace.unreadNotificationCount}
          teacherContext={teacherContext}
          currentPath={pathname}
        >
          {children}
        </TeacherPortalShell>
      ) : (
        <SelfServicePortalShell workspace={workspace} kind={kind ?? null} currentPath={pathname}>
          {children}
        </SelfServicePortalShell>
      )}
    </PortalLocaleProvider>
  );
}
