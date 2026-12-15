import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { CompanyVisionPage } from "@/features/marketing/company/CompanyVisionPage";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/company/vision",
  title: "Vision & Manifesto — The Future of Connected Education | Arclivo",
  description:
    "How ArclivoLabs approaches accessible educational architecture, clear daily faculty workflows, and transparent school digital identity.",
  hasHindiTranslation: true,
});

export default function CompanyVisionRoute() {
  return <CompanyVisionPage />;
}
