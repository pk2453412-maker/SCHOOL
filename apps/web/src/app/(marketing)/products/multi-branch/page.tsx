import type { Metadata } from "next";
import { MultiBranchManagementPage } from "@/features/marketing/products/multi-branch/MultiBranchManagementPage";

export const metadata: Metadata = {
  title: "Multi-Branch School Management — Arclivo School Cloud",
  description:
    "Manage multiple school campuses under one centralized foundation with branch-scoped permissions, consolidated oversight, and independent websites.",
  alternates: { canonical: "/products/multi-branch" },
};

export default function MultiBranchRoute() {
  return <MultiBranchManagementPage />;
}
