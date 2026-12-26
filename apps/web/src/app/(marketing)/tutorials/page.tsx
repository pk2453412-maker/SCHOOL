import type { Metadata } from "next";
import { AcademyCatalogClient } from "@/features/marketing/academy";

export const metadata: Metadata = {
  title: "Product Tutorials & Learning Center | Arclivo School Cloud",
  description:
    "Role-organized written tutorials and workflow guides for school administrators, principals, teachers, parents, and accountants.",
  alternates: { canonical: "/tutorials" },
};

export default function TutorialsRoute() {
  return <AcademyCatalogClient />;
}
