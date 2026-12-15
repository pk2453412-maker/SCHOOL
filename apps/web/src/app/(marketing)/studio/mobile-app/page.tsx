import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import {
  listStudioAvailableTemplates,
  SchoolStudioWorkspace,
} from "@/features/marketing/school-studio";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/studio/mobile-app",
  title: "School Mobile App Studio — Android APK & iPhone PWA Concept Preview",
  description:
    "Preview your school-branded Android APK and Safari iPhone PWA experience across Splash, Login, Student, Parent, Teacher, Attendance, Fees, and Results screens.",
  hasHindiTranslation: true,
});

export default function SchoolMobileStudioRoute() {
  const templates = listStudioAvailableTemplates();
  return <SchoolStudioWorkspace mode="mobile-app" templates={templates} />;
}
