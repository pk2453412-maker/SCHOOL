import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { ErpSelectorClient } from "@/features/marketing/tools";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/tools/erp-selector",
  title: "School ERP Selection Guide — Deterministic Module Blueprint | Arclivo",
  description:
    "Identify essential, recommended, and optional school management modules matched to your institution size, branches, and workflows.",
  hasHindiTranslation: true,
});

export default function ErpSelectorToolRoute() {
  return <ErpSelectorClient />;
}
