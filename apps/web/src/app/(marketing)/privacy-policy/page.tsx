import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Privacy & Child Safeguarding Policy — Arclivo School Cloud",
  description:
    "Data stewardship, multi-tenant isolation, and student privacy commitments for Arclivo School Cloud.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyAliasRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.PRIVACY} />;
}
