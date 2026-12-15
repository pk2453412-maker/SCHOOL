import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { TechnologyPageClient } from "@/features/marketing/technology/TechnologyPageClient";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/technology",
  title: "Platform Technology — The Engineering Behind The Connected Campus",
  description:
    "Interactive architecture blueprint covering multi-tenant school portals, authorized APIs, integer finance ledgers, and PostgreSQL row-level isolation.",
  hasHindiTranslation: true,
});

export default function TechnologyRoute() {
  return <TechnologyPageClient />;
}
