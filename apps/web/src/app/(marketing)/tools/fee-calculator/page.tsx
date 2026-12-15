import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { FeeCalculatorClient } from "@/features/marketing/tools";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/tools/fee-calculator",
  title: "School Fee Collection Calculator — Minor-Unit Projection | Arclivo",
  description:
    "Model gross tuition, concessions, net billable fees, expected receipts, and outstanding balance in browser-only paise precision.",
  hasHindiTranslation: true,
});

export default function FeeCalculatorToolRoute() {
  return <FeeCalculatorClient />;
}
