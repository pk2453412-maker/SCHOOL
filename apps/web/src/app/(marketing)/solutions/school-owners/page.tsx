import type { Metadata } from "next";
import { SchoolOwnersSolutionPage } from "@/features/marketing/solutions/SchoolOwnersSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for School Owners & Trustees | Arclivo School Cloud",
  description:
    "Give school founders and management committees organized visibility into admissions, fee collections, staffing, and multi-branch reporting.",
  alternates: { canonical: "/solutions/school-owners" },
};

export default function SchoolOwnersSolutionRoute() {
  return <SchoolOwnersSolutionPage />;
}
