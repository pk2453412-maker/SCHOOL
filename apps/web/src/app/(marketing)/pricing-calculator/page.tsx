import { Suspense } from "react";
import type { Metadata } from "next";
import { getPublicPublishedPlans } from "@/server/marketing/public-plans.service";
import { PricingCalculatorPage } from "@/features/marketing/pricing/PricingCalculatorPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "School Requirements & Pricing Calculator | Arclivo School Cloud",
  description:
    "Assemble student strength, campus count, billing cycle, and module requirements to review approved pricing estimates or request an institutional quote.",
  alternates: { canonical: "/pricing-calculator" },
};

export default async function PricingCalculatorRoute() {
  const catalog = await getPublicPublishedPlans();
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <PricingCalculatorPage catalog={catalog} />
    </Suspense>
  );
}
