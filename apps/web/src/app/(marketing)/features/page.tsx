import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { FeatureDirectoryClient } from "@/features/marketing/products/catalog/FeatureDirectoryClient";

export const metadata = buildProductPageMetadata(getProductEntry("all-features"));

export default function AllFeaturesRoute() {
  return <FeatureDirectoryClient />;
}
