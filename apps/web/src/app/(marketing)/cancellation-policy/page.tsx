import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Subscription Cancellation Policy — Arclivo School Cloud",
  description:
    "Non-renewal guidelines, billing interval continuity, and institutional data export guidance for Arclivo School Cloud.",
  alternates: { canonical: "/cancellation-policy" },
};

export default function CancellationPolicyRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.CANCELLATION_POLICY} />;
}
