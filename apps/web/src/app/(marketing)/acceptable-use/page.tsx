import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Acceptable Use Policy — Arclivo School Cloud",
  description:
    "Permitted institutional conduct, tenant security rules, and communication standards on Arclivo School Cloud.",
  alternates: { canonical: "/acceptable-use" },
};

export default function AcceptableUseRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.ACCEPTABLE_USE} />;
}
