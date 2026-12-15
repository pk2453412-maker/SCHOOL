import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { AcademyCatalogClient } from "@/features/marketing/academy";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/academy",
  title: "Arclivo Video Academy — Learn Your Way Around The Campus",
  description:
    "Role-based learning pathways for administrators, teachers, bursars, website teams, students, and parents.",
  hasHindiTranslation: true,
});

export default function AcademyIndexRoute() {
  return <AcademyCatalogClient />;
}
