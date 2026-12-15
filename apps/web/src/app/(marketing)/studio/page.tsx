import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import {
  listStudioAvailableTemplates,
  SchoolStudioWorkspace,
} from "@/features/marketing/school-studio";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/studio",
  title: "Arclivo School Studio — Imagine Your School, Digitally Connected",
  description:
    "Customize your school identity, temporary emblem logo, WCAG-audited colors, website template, and Android/iPhone PWA app preview instantly without registration.",
  hasHindiTranslation: true,
});

export default function SchoolStudioRoute() {
  const templates = listStudioAvailableTemplates();
  return <SchoolStudioWorkspace mode="overview" templates={templates} />;
}
