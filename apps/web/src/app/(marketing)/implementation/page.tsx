import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { ImplementationPageClient } from "@/features/marketing/implementation";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/implementation",
  title: "School Implementation Guide — 10 Stages to a Connected Campus",
  description:
    "Understand the ten stages from preparing institutional student and academic data to launching your school website, training faculty, and running ongoing operations.",
  hasHindiTranslation: true,
});

export default function ImplementationRoute() {
  return <ImplementationPageClient />;
}
