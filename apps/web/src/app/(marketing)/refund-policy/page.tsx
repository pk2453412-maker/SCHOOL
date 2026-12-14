import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Subscription Refund Policy — Arclivo School Cloud",
  description:
    "Platform subscription lifecycle, onboarding consultation transparency, and student tuition refund separation notice.",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.REFUND_POLICY} />;
}
