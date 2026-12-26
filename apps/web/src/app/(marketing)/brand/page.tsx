import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { BrandCenterPage } from "@/features/marketing/brand-center/BrandCenterPage";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/brand",
  title: "Brand & Media Center | Arclivo School Cloud",
  description:
    "Download Arclivo School Cloud logos and find the colours, typefaces and names to use in print and online.",
  hasHindiTranslation: true,
});

export default function BrandCenterRoute() {
  return <BrandCenterPage />;
}
