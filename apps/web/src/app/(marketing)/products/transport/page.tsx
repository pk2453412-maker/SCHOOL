import type { Metadata } from "next";
import { TransportManagementPage } from "@/features/marketing/products/transport/TransportManagementPage";

export const metadata: Metadata = {
  title: "Transport Management — Arclivo School Cloud",
  description:
    "Manage school buses, routes, pickup and drop stops, driver verification, pre-trip safety checklists, student allocations, and trip boarding records.",
  alternates: { canonical: "/products/transport" },
};

export default function TransportRoute() {
  return <TransportManagementPage />;
}
