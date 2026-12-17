import type { ReactNode } from "react";
import { SchoolPortalLayout } from "@/features/workspace/SchoolPortalLayout";
import { WorkspaceStateScreen } from "@/features/workspace/WorkspaceErrorStates";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { QueryProvider } from "@/providers/query-provider";

export const dynamic = "force-dynamic";

export default async function PortalGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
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

  if (workspace.noAuthorizedBranch) {
    return (
      <WorkspaceStateScreen
        kind="NO_AUTHORIZED_BRANCH"
        message="Your account has an active school membership, but no active branch is assigned to your profile yet. Contact your school administrator."
        schoolName={workspace.branding.schoolName}
        availableWorkspaces={workspace.availableWorkspaces}
      />
    );
  }

  return (
    <QueryProvider>
      <PortalLocaleProvider>
        <SchoolPortalLayout workspace={workspace}>
          {children}
        </SchoolPortalLayout>
      </PortalLocaleProvider>
    </QueryProvider>
  );
}
