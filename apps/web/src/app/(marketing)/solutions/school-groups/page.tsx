import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { SchoolGroupsSolutionPage } from "@/features/marketing/solutions/SchoolGroupsSolutionPage";

export const metadata = buildProductPageMetadata(getProductEntry("solutions-school-groups"));

export default function SolutionsSchoolGroupsRoute() {
  return <SchoolGroupsSolutionPage />;
}
