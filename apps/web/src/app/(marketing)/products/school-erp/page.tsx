import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { SchoolErpCommandPage } from "@/features/marketing/products/erp/SchoolErpCommandPage";

export const metadata = buildProductPageMetadata(getProductEntry("school-erp"));

export default function SchoolErpRoute() {
  return <SchoolErpCommandPage />;
}
