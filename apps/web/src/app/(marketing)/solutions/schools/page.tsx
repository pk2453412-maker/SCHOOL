import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { SchoolsSolutionPage } from "@/features/marketing/solutions/SchoolsSolutionPage";

export const metadata = buildProductPageMetadata(getProductEntry("solutions-schools"));

export default function SolutionsSchoolsRoute() {
  return <SchoolsSolutionPage />;
}
