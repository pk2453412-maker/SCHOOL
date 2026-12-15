import { getPublicPublishedPlans } from "@/server/marketing/public-plans.service";
import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { SoftwareCostClient } from "@/features/marketing/tools";

export const dynamic = "force-dynamic";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/tools/software-cost",
  title: "School Software Cost Estimator — Approved Plan Evaluator | Arclivo",
  description:
    "Evaluate campus size, branch count, required modules, and billing cadence against published active Arclivo subscription plans.",
  hasHindiTranslation: true,
});

export default async function SoftwareCostToolRoute() {
  const catalog = await getPublicPublishedPlans();
  return <SoftwareCostClient catalog={catalog} />;
}
