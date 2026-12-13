import type { ReactNode } from "react";
import { SelfServiceRouteShell } from "@/features/self-service/SelfServiceRouteShell";
import { WorkspaceStateScreen } from "@/features/workspace/WorkspaceErrorStates";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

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

  // Personal portals are scoped by linked identities and do not require staff branch membership.
  const shellWorkspace = {
    context: { schoolId: workspace.context.schoolId },
    user: workspace.user,
    branding: { schoolName: workspace.branding.schoolName },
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
  return <SelfServiceRouteShell workspace={shellWorkspace}>{children}</SelfServiceRouteShell>;
}
