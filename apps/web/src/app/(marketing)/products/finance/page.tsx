import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { FinanceClarityPage } from "@/features/marketing/products/finance/FinanceClarityPage";

export const metadata = buildProductPageMetadata(getProductEntry("finance"));

export default function FinanceRoute() {
  return <FinanceClarityPage />;
}
