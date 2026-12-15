import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { GuidedTourPageClient } from "@/features/marketing/guided-tour";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/tour",
  title: "Guided Product Tour — A Walk Through Your Digital Campus | Arclivo",
  description:
    "Explore Arclivo School Cloud across ten architectural chapters filtered for school owners, principals, administrators, teachers, or parents.",
  hasHindiTranslation: true,
});

export default function GuidedTourRoute() {
  return <GuidedTourPageClient />;
}
