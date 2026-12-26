import type { Metadata } from "next";
import { MultiBranchSchoolsSolutionPage } from "@/features/marketing/solutions/MultiBranchSchoolsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for Multi-Branch Schools | Arclivo School Cloud",
  description:
    "Unify consolidated governance across multi-branch school groups while preserving branch-specific fee structures, operations, and websites.",
  alternates: { canonical: "/solutions/multi-branch-schools" },
};

export default function MultiBranchSchoolsSolutionRoute() {
  return <MultiBranchSchoolsSolutionPage />;
}
