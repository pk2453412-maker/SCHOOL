import { LmsPortalView } from "@/features/lms/LmsPortalSections";
import { isTeacherLmsWorkspace } from "@/features/teacher-portal/teacher-lms-page-guard";
import { TeacherLessonPlansView } from "@/features/teacher-portal/views/TeacherLessonPlansView";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (await isTeacherLmsWorkspace()) {
    return <TeacherLessonPlansView />;
  }
  return <LmsPortalView section="lesson-plans" />;
}
