import type { Metadata } from "next";
import { SchoolOperationsSolutionPage } from "@/features/marketing/solutions/SchoolOperationsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for School Operations Teams | Arclivo School Cloud",
  description:
    "Focused workspaces for librarians, receptionists, transport managers, bus drivers, hostel wardens, inventory stores, and examination cells.",
  alternates: { canonical: "/solutions/school-operations" },
};

export default function SchoolOperationsSolutionRoute() {
  return <SchoolOperationsSolutionPage />;
}
