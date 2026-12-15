import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import {
  APPROVED_CUSTOMER_STORIES,
  CustomerStoriesPageClient,
} from "@/features/marketing/customer-stories";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/customers",
  title: "Customer Stories — Verified School Experiences | Arclivo",
  description:
    "Institutional case study framework publishing only verified schools with formal publication consent—never synthetic testimonials.",
  hasHindiTranslation: true,
});

export default function CustomersIndexRoute() {
  return <CustomerStoriesPageClient stories={APPROVED_CUSTOMER_STORIES} />;
}
