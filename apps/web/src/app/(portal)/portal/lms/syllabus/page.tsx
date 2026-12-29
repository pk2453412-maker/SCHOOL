import { LmsPortalView } from "@/features/lms/LmsPortalSections";
import { isTeacherLmsWorkspace } from "@/features/teacher-portal/teacher-lms-page-guard";
import { TeacherSyllabusView } from "@/features/teacher-portal/views/TeacherLmsViews";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (await isTeacherLmsWorkspace()) {
    return <TeacherSyllabusView />;
  }
  return <LmsPortalView section="syllabus" />;
}
