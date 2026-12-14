import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { ExaminationsStoryPage } from "@/features/marketing/products/examinations/ExaminationsStoryPage";

export const metadata = buildProductPageMetadata(getProductEntry("examinations"));

export default function ExaminationsRoute() {
  return <ExaminationsStoryPage />;
}
