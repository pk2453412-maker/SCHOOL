import type { Metadata } from "next";
import { LibraryManagementPage } from "@/features/marketing/products/library/LibraryManagementPage";

export const metadata: Metadata = {
  title: "Library Management — Arclivo School Cloud",
  description:
    "Organize school library catalogs with ISBN validation, accession numbers, barcodes, reservations, issue/return tracking, and stock checks.",
  alternates: { canonical: "/products/library" },
};

export default function LibraryRoute() {
  return <LibraryManagementPage />;
}
