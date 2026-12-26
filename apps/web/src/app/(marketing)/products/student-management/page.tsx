import type { Metadata } from "next";
import { StudentManagementPage } from "@/features/marketing/products/student-management/StudentManagementPage";

export const metadata: Metadata = {
  title: "Student Information System — Arclivo School Cloud",
  description:
    "Manage longitudinal student profiles, verified guardians, class allocations, attendance summaries, private documents, ID cards, and promotions.",
  alternates: { canonical: "/products/student-management" },
};

export default function StudentManagementRoute() {
  return <StudentManagementPage />;
}
