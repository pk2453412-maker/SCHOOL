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
        branchName={null}
        sessionName={null}
      />
    );
  }
  return (
    <LibrarianDashboardView
      schoolName={workspace.branding.schoolName}
      staffName={workspace.user.fullName}
      branchName={workspace.currentBranch?.name ?? null}
      sessionName={workspace.currentSession?.name ?? null}
    />
  );
}
