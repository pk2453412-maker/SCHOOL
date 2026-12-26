import type { Metadata } from "next";
import { DocumentsCertificatesPage } from "@/features/marketing/products/documents/DocumentsCertificatesPage";

export const metadata: Metadata = {
  title: "ID Cards & Certificates — Arclivo School Cloud",
  description:
    "Generate printable student and employee ID cards, transfer certificates, bonafide letters, and academic certificates with QR verification.",
  alternates: { canonical: "/products/documents" },
};

export default function DocumentsRoute() {
  return <DocumentsCertificatesPage />;
}
