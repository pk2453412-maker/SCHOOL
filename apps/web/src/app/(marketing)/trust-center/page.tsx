import type { Metadata } from "next";
import { TrustCenterPage } from "@/features/marketing/trust-center/TrustCenterPage";

export const metadata: Metadata = {
  title: "Security & Trust Center | Arclivo School Cloud",
  description:
    "Inspect Arclivo School Cloud's multi-tenant data separation, role-based access controls, storage isolation, and transparent security disclosures.",
  alternates: { canonical: "/trust-center" },
};

export default function TrustCenterRoute() {
  return <TrustCenterPage />;
}
