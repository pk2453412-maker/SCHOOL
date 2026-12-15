import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import {
  listStudioAvailableTemplates,
  SchoolStudioWorkspace,
} from "@/features/marketing/school-studio";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/studio/website",
  title: "School Website Studio — Responsive Template & Brand Preview",
  description:
    "Customize institutional colors, typography presets, and responsive multi-page school website templates in an isolated browser sandbox.",
  hasHindiTranslation: true,
});

export default function SchoolWebsiteStudioRoute() {
  const templates = listStudioAvailableTemplates();
  return <SchoolStudioWorkspace mode="website" templates={templates} />;
}
