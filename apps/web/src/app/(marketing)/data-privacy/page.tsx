import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Data Privacy & Isolation — Arclivo School Cloud",
  description:
    "Multi-tenant isolation, institutional data ownership, and student safeguarding standards on Arclivo School Cloud.",
  alternates: { canonical: "/data-protection" },
};

export default function DataPrivacyAliasRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.DATA_PROTECTION} />;
}
