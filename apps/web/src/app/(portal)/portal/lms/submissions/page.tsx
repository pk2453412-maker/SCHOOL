import { LmsPortalView } from "@/features/lms/LmsPortalSections";
import { isTeacherLmsWorkspace } from "@/features/teacher-portal/teacher-lms-page-guard";
import { TeacherHomeworkView } from "@/features/teacher-portal/views/TeacherHomeworkView";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (await isTeacherLmsWorkspace()) {
    return <TeacherHomeworkView defaultTab="submissions" />;
  }
  return <LmsPortalView section="submissions" />;
}
