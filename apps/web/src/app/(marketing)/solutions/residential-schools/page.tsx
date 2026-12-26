import type { Metadata } from "next";
import { ResidentialSchoolsSolutionPage } from "@/features/marketing/solutions/ResidentialSchoolsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for Residential & Boarding Schools | Arclivo School Cloud",
  description:
    "Organize hostel room allocations, warden attendance roll calls, authorized guardian gate passes, and campus welfare boundaries.",
  alternates: { canonical: "/solutions/residential-schools" },
};

export default function ResidentialSchoolsSolutionRoute() {
  return <ResidentialSchoolsSolutionPage />;
}
