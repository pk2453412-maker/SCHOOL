import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { AutomationCanvasPage } from "@/features/marketing/products/automation/AutomationCanvasPage";

export const metadata = buildProductPageMetadata(getProductEntry("automation"));

export default function AutomationRoute() {
  return <AutomationCanvasPage />;
}
