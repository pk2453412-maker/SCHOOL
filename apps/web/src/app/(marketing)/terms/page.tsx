import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Platform Terms of Service — Arclivo School Cloud",
  description:
    "Authorized institutional access, academic and financial record integrity, and platform governance boundaries.",
  alternates: { canonical: "/terms" },
};

export default function TermsRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.TERMS} />;
}
