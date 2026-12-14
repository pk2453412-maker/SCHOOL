import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { MobileAppsSuitePage } from "@/features/marketing/products/mobile-apps/MobileAppsSuitePage";

export const metadata = buildProductPageMetadata(getProductEntry("mobile-apps"));

export default function MobileAppsRoute() {
  return <MobileAppsSuitePage />;
}
