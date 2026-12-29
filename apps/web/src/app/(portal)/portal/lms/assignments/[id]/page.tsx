import { LmsPortalView } from "@/features/lms/LmsPortalSections";
import { isTeacherLmsWorkspace } from "@/features/teacher-portal/teacher-lms-page-guard";
import { TeacherHomeworkView } from "@/features/teacher-portal/views/TeacherHomeworkView";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (await isTeacherLmsWorkspace()) {
    const { id } = await params;
    return (
      <TeacherHomeworkView
        initialAssignmentId={decodeURIComponent(id)}
        defaultTab="submissions"
      />
    );
  }
  return <LmsPortalView section="assignments" />;
}
