import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Privacy & Child Safeguarding Policy — Arclivo School Cloud",
  description:
    "Arclivo School Cloud privacy commitments, school data controller responsibilities, verified guardianship rules, and child safeguarding controls.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.PRIVACY} />;
}
