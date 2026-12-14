import {
  getPublicPublishedPlans,
} from "@/server/marketing/public-plans.service";
import { PricingConfiguratorPage } from "@/features/marketing/pricing/PricingConfiguratorPage";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing & Institutional Configurator — Arclivo School Cloud",
  description:
    "Configure school size, branch count, capabilities, and optional onboarding services to review your matching Arclivo subscription tier.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingRoute() {
  const catalog = await getPublicPublishedPlans();
  return <PricingConfiguratorPage catalog={catalog} />;
}
