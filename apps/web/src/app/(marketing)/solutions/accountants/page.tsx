import type { Metadata } from "next";
import { AccountantsSolutionPage } from "@/features/marketing/solutions/AccountantsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for School Accountants | Arclivo School Cloud",
  description:
    "Give school accounts offices clear fee schedules, sequential receipts, concessions, dues tracking, expenses, and audit-ready reconciliation.",
  alternates: { canonical: "/solutions/accountants" },
};

export default function AccountantsSolutionRoute() {
  return <AccountantsSolutionPage />;
}
