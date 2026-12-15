import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { WebsiteAuditClient } from "@/features/marketing/tools";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/tools/website-audit",
  title: "School Website Hygiene Audit — Safe Metadata & Accessibility Check",
  description:
    "Verify HTTPS, mobile viewport, headings, image alt text, and bounded same-origin links on public school websites with SSRF protection.",
  hasHindiTranslation: true,
});

export default function WebsiteAuditToolRoute() {
  return <WebsiteAuditClient />;
}
