import type { Metadata } from "next";
import { ParentsSolutionPage } from "@/features/marketing/solutions/ParentsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for Parents | Arclivo School Cloud",
  description:
    "Let parents track attendance, homework, school circulars, transport stops, exam results, and fee receipts cleanly across children.",
  alternates: { canonical: "/solutions/parents" },
};

export default function ParentsSolutionRoute() {
  return <ParentsSolutionPage />;
}
