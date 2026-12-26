import type { Metadata } from "next";
import { legalDocumentsCatalog } from "@/features/marketing/legal/legal-documents-data";
import { LegalDocumentView } from "@/features/marketing/legal/LegalDocumentView";

export const metadata: Metadata = {
  title: "Cookie & Local Storage Policy — Arclivo School Cloud",
  description:
    "Transparent disclosure covering public marketing pages and strictly necessary session cookies for school portals.",
  alternates: { canonical: "/cookie-policy" },
};

export default function CookiePolicyRoute() {
  return <LegalDocumentView document={legalDocumentsCatalog.COOKIE_POLICY} />;
}
