import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { BrandCenterPage } from "@/features/marketing/brand-center/BrandCenterPage";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/brand",
  title: "Brand & Media Center — Approved Marks & Tokens | Arclivo",
  description:
    "Official downloadable Arclivo School Cloud marks, clear-space guidance, color tokens, and approved brand nomenclature.",
  hasHindiTranslation: true,
});

export default function BrandCenterRoute() {
  return <BrandCenterPage />;
}
