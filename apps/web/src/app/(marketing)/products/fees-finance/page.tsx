import type { Metadata } from "next";
import { FinanceClarityPage } from "@/features/marketing/products/finance/FinanceClarityPage";

export const metadata: Metadata = {
  title: "Fees & Finance Management — Arclivo School Cloud",
  description:
    "Run minor-unit fee billing, concessions, official PDF receipts, outstanding fee tracking, expenses, and double-entry accounting inside Arclivo.",
  alternates: { canonical: "/products/fees-finance" },
};

export default function FeesFinanceRoute() {
  return <FinanceClarityPage />;
}
