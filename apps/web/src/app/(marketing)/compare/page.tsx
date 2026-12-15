import { getPublicPublishedPlans } from "@/server/marketing/public-plans.service";
import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { ComparePageClient } from "@/features/marketing/compare";

export const dynamic = "force-dynamic";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/compare",
  title: "Compare Campus Approaches & Architecture Plans — Arclivo",
  description:
    "Neutral side-by-side comparison of manual registers, disconnected point utilities, Arclivo Connected Campus, and published plan scopes.",
  hasHindiTranslation: true,
});

export default async function CompareRoute() {
  const catalog = await getPublicPublishedPlans();
  return <ComparePageClient catalog={catalog} />;
}
