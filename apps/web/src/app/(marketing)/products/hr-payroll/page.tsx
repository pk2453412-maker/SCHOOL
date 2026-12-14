import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { HrPayrollPage } from "@/features/marketing/products/people/HrPayrollPage";

export const metadata = buildProductPageMetadata(getProductEntry("hr-payroll"));

export default function HrPayrollRoute() {
  return <HrPayrollPage />;
}
