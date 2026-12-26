import type { Metadata } from "next";
import { PartnersMarketingPage } from "@/features/marketing/partners/PartnersMarketingPage";

export const metadata: Metadata = {
  title: "School Partner Program | Arclivo School Cloud",
  description:
    "Partner with ArclivoLabs to introduce Arclivo School Cloud to institutions in your region. Explore partner application, training, and referral tracking.",
  alternates: { canonical: "/partners" },
};

export default function PartnersRoute() {
  return <PartnersMarketingPage />;
}
