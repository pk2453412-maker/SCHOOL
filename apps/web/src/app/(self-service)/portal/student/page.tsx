import Link from "next/link";
import { StudentDashboardView } from "@/features/student-portal/StudentDashboardView";
import { StudentEmptyState, StudentPageHeader } from "@/features/student-portal/StudentPrimitives";
import { getOwnStudentExtendedProfile } from "@/server/workspace/student-portal.service";
import { StudentServiceError } from "@/server/students/student-auth";

export const dynamic = "force-dynamic";

export default async function StudentWorkspacePage() {
  let profile: Awaited<ReturnType<typeof getOwnStudentExtendedProfile>> | null = null;
  let linkRequired = false;

  try {
    profile = await getOwnStudentExtendedProfile();
  } catch (error) {
    if (error instanceof StudentServiceError && (error.code === "STUDENT_LINK_REQUIRED" || error.status === 403)) {
      linkRequired = true;
    } else {
      throw error;
    }
  }

  if (linkRequired || !profile) {
    return (
      <div className="space-y-5">
        <StudentPageHeader
          title="Student account not linked"
          subtitle="Your login is active, but no student enrollment record is linked yet."
        />
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentEmptyState
            title="Contact your school office"
            description="Ask your school administrator to link your user account to your student record."
            action={
              <Link
                href="/portal/self-service"
                className="inline-flex min-h-9 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                View available workspaces
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const classLabel = profile.className
    ? `${profile.className}${profile.sectionName ? ` ${profile.sectionName}` : ""}`
    : null;

  return (
    <StudentDashboardView
      studentName={profile.name}
      schoolName={profile.schoolName}
      schoolTimezone={profile.schoolTimezone}
      classNameLabel={classLabel}
      academicSessionName={profile.academicSession}
    />
  );
}
