import type { Metadata } from "next";
import { AdministratorsSolutionPage } from "@/features/marketing/solutions/AdministratorsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for School Administrators | Arclivo School Cloud",
  description:
    "Streamline school admissions, student dossiers, section promotions, ID cards, certificates, and front-office coordination.",
  alternates: { canonical: "/solutions/administrators" },
};

export default function AdministratorsSolutionRoute() {
  return <AdministratorsSolutionPage />;
}
