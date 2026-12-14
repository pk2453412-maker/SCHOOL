import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { WebsiteStudioPage } from "@/features/marketing/products/website-builder/WebsiteStudioPage";

export const metadata = buildProductPageMetadata(getProductEntry("website-builder"));

export default function WebsiteBuilderRoute() {
  return <WebsiteStudioPage />;
}
