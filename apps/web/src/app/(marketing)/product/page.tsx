import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { ProductDirectoryPage } from "@/features/marketing/products/overview/ProductDirectoryPage";

export const metadata = buildProductPageMetadata(getProductEntry("product-overview"));

export default function ProductOverviewRoute() {
  return <ProductDirectoryPage />;
}
