import type { Metadata } from "next";
import { TrustCenterPage } from "@/features/marketing/trust-center/TrustCenterPage";

export const metadata: Metadata = {
  title: "Security & Trust Center — Arclivo School Cloud",
  description:
    "Review Arclivo School Cloud tenant isolation via PostgreSQL RLS, private storage boundaries, verified guardianship rules, and live platform health.",
  alternates: { canonical: "/security" },
};

export default function SecurityRoute() {
  return <TrustCenterPage />;
}
