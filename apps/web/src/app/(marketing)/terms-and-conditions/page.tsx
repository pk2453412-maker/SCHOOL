import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Terms & Conditions — Arclivo School Cloud",
  description:
    "Platform service terms, institutional account ownership, and operational scope for Arclivo School Cloud.",
  alternates: { canonical: "/terms" },
};

export default function TermsAndConditionsAliasRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.TERMS} />;
}
