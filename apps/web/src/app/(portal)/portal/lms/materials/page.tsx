import { LmsPortalView } from "@/features/lms/LmsPortalSections";
import { isTeacherLmsWorkspace } from "@/features/teacher-portal/teacher-lms-page-guard";
import { TeacherMaterialsView } from "@/features/teacher-portal/views/TeacherLmsViews";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (await isTeacherLmsWorkspace()) {
    return <TeacherMaterialsView />;
  }
  return <LmsPortalView section="materials" />;
}
