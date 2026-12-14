import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Data Protection Architecture — Arclivo School Cloud",
  description:
    "Tenant isolation via PostgreSQL Row-Level Security, storage separation, authentication controls, and encryption boundaries.",
  alternates: { canonical: "/data-protection" },
};

export default function DataProtectionRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.DATA_PROTECTION} />;
}
