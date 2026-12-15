import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { ToolsDirectoryPage } from "@/features/marketing/tools";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/tools",
  title: "Free School Management Tools & Calculators — Arclivo",
  description:
    "Digital readiness audit, fee collection calculator, ERP selection guide, software cost estimator, and SSRF-safe website hygiene checker—without email gates.",
  hasHindiTranslation: true,
});

export default function FreeToolsDirectoryRoute() {
  return <ToolsDirectoryPage />;
}
