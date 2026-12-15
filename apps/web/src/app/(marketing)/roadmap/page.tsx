import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import {
  listApprovedPublicRoadmapItems,
  RoadmapPageClient,
} from "@/features/marketing/roadmap";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/roadmap",
  title: "Product Roadmap — The Next Chapter | Arclivo School Cloud",
  description:
    "Inspect approved Arclivo School Cloud roadmap initiatives filtered by product area and maturity stage, distinctly separated from shipped capabilities.",
  hasHindiTranslation: true,
});

export default function RoadmapRoute() {
  const items = listApprovedPublicRoadmapItems();
  return <RoadmapPageClient items={items} />;
}
