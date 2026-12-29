import { LibrarianDashboardView } from "@/features/librarian-portal/views/LibrarianDashboardView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function LibraryDeskPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") {
    return (
      <LibrarianDashboardView
        schoolName="Arclivo School"
        staffName="Librarian"
        permissions={[]}
        branchName={null}
        sessionName={null}
      />
    );
  }
  return (
    <LibrarianDashboardView
      key={[
        workspace.context.schoolId,
        workspace.context.branchId,
        workspace.context.membershipId,
      ].join(":")}
      schoolName={workspace.branding.schoolName}
      staffName={workspace.user.fullName}
      timezone={workspace.context.timezone}
      permissions={workspace.context.permissions}
      branchName={workspace.currentBranch?.name ?? null}
      sessionName={workspace.currentSession?.name ?? null}
    />
  );
}
