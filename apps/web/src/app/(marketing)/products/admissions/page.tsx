import type { Metadata } from "next";
import { AdmissionsManagementPage } from "@/features/marketing/products/admissions/AdmissionsManagementPage";

export const metadata: Metadata = {
  title: "Admission Management — Arclivo School Cloud",
  description:
    "Capture parent enquiries, manage admission applications and document checks, approve seats, and convert applicants into enrolled students.",
  alternates: { canonical: "/products/admissions" },
};

export default function AdmissionsRoute() {
  return <AdmissionsManagementPage />;
}
