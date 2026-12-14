import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { AnalyticsIntelligencePage } from "@/features/marketing/products/analytics/AnalyticsIntelligencePage";

export const metadata = buildProductPageMetadata(getProductEntry("analytics"));

export default function AnalyticsRoute() {
  return <AnalyticsIntelligencePage />;
}
