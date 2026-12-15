import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { GettingStartedClient } from "@/features/marketing/documentation";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/getting-started",
  title: "Getting Started by Campus Role — Arclivo Documentation",
  description:
    "Curated onboarding documentation and live interactive sandboxes across Owner, Principal, Admin, Teacher, Bursar, Student, Parent, Employee, and Website roles.",
  hasHindiTranslation: true,
});

export default function GettingStartedRoute() {
  return <GettingStartedClient />;
}
