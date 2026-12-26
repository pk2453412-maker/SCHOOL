import type { Metadata } from "next";
import { InventoryManagementPage } from "@/features/marketing/products/inventory/InventoryManagementPage";

export const metadata: Metadata = {
  title: "Inventory & Asset Management — Arclivo School Cloud",
  description:
    "Track school supplies, textbooks, suppliers, purchase orders, goods receipts, physical stocktakes, and school equipment custody cleanly.",
  alternates: { canonical: "/products/inventory" },
};

export default function InventoryRoute() {
  return <InventoryManagementPage />;
}
