import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { LiveDemoSchoolPage } from "@/features/marketing/live-demo";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/demo/school",
  title: "Arclivo Demo Academy — Isolated Role-Based ERP Demo",
  description:
    "Explore Arclivo Demo Academy across School Administrator, Principal, Teacher, Student, Parent, Accountant, and Employee portals inside a safely isolated sandbox.",
  hasHindiTranslation: true,
});

export default function LiveDemoSchoolRoute() {
  return <LiveDemoSchoolPage />;
}
