import { LmsPortalView } from "@/features/lms/LmsPortalSections";
import { isTeacherLmsWorkspace } from "@/features/teacher-portal/teacher-lms-page-guard";
import { TeacherQuizzesView } from "@/features/teacher-portal/views/TeacherLmsViews";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (await isTeacherLmsWorkspace()) {
    return <TeacherQuizzesView defaultTab="question-bank" />;
  }
  return <LmsPortalView section="question-bank" />;
}
