import { Directory } from "@/features/marketing/showcase/Directory";
import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";

export const metadata = buildProductPageMetadata({
  ...getProductEntry("solutions-schools"),
  route: "/solutions",
  seoTitle: "School management solutions by role and school type | Arclivo",
  seoDescription:
    "Find tools for school leaders, teachers, families and campus teams, from single schools to residential campuses and school groups.",
});
export default function SolutionsIndexRoute() {
  return <Directory kind="solutions" />;
}
