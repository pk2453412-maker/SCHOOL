import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SelfServiceRouteShell } from "@/features/self-service/SelfServiceRouteShell";
import { WorkspaceStateScreen } from "@/features/workspace/WorkspaceErrorStates";
import { isLibrarianOnlyActor } from "@/features/librarian-portal/librarian-portal-config";
import { isTeacherOnlyActor } from "@/features/teacher-portal/teacher-portal-config";
import { isParentOnlyActor } from "@/features/parent-portal/parent-portal-config";
import { isStudentOnlyActor } from "@/features/student-portal/student-portal-config";
import { resolveParentShellContext } from "@/server/workspace/parent-navigation.service";
import { resolveStudentShellContext } from "@/server/workspace/student-navigation.service";
import { resolveTeacherShellContext } from "@/server/workspace/teacher-navigation.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Arclivo", statusBarStyle: "default" },
};

export const dynamic = "force-dynamic";

export default async function SelfServiceLayout({ children }: { children: ReactNode }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") {
    return (
      <WorkspaceStateScreen
        kind={workspace.status}
        message={workspace.message}
        schoolName={workspace.schoolName}
        availableWorkspaces={workspace.availableWorkspaces}
      />
    );
  }

  const isStudentOnly = isStudentOnlyActor(
    workspace.context.roleKeys,
    workspace.user.membershipType,
  );
  const isParentOnly = isParentOnlyActor(
    workspace.context.roleKeys,
    workspace.user.membershipType,
  );
  const isLibrarianOnly = isLibrarianOnlyActor(workspace.context.roleKeys);
  const isTeacherOnly = isTeacherOnlyActor(workspace.context.roleKeys);
  const studentContext =
    isParentOnly || isLibrarianOnly || isTeacherOnly ? null : await resolveStudentShellContext();
  const parentContext =
    isStudentOnly || isLibrarianOnly || isTeacherOnly ? null : await resolveParentShellContext();
  const teacherContext = isTeacherOnly ? await resolveTeacherShellContext() : null;

  // Personal portals are scoped by linked identities and do not require staff branch membership.
  const shellWorkspace = {
    context: { schoolId: workspace.context.schoolId },
    user: workspace.user,
    branding: {
      schoolName: workspace.branding.schoolName,
      logoUrl: workspace.branding.logoUrl,
    },
    availableWorkspaces: workspace.availableWorkspaces.map(({ schoolId, schoolName }) => ({
      schoolId,
      schoolName,
    })),
    currentBranch: workspace.currentBranch
      ? { id: workspace.currentBranch.id, name: workspace.currentBranch.name }
      : null,
    authorizedBranches: workspace.authorizedBranches.map(({ id, name, isPrimary }) => ({
      id,
      name,
      isPrimary,
    })),
    canSwitchBranch: workspace.canSwitchBranch,
    canViewAllBranches: workspace.canViewAllBranches,
    currentSession: workspace.currentSession
      ? {
          id: workspace.currentSession.id,
          code: workspace.currentSession.code,
          name: workspace.currentSession.name,
          isCurrent: workspace.currentSession.isCurrent,
          isLocked: workspace.currentSession.isLocked,
        }
      : null,
    availableSessions: workspace.availableSessions.map(({ id, code, isCurrent, isLocked }) => ({
      id,
      code,
      isCurrent,
      isLocked,
    })),
    unreadNotificationCount: workspace.unreadNotificationCount,
  };
  return (
    <SelfServiceRouteShell
      workspace={shellWorkspace}
      isStudentOnly={isStudentOnly}
      studentContext={studentContext}
      isParentOnly={isParentOnly}
      parentContext={parentContext}
      isLibrarianOnly={isLibrarianOnly}
      isTeacherOnly={isTeacherOnly}
      teacherContext={teacherContext}
    >
      {children}
    </SelfServiceRouteShell>
  );
}
