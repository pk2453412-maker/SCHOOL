import type { Metadata } from "next";
import { HostelManagementPage } from "@/features/marketing/products/hostel/HostelManagementPage";

export const metadata: Metadata = {
  title: "Hostel Management — Arclivo School Cloud",
  description:
    "Manage hostel buildings, room and bed allocations, roll call attendance, visitors, mess preferences, requests, and confidential student welfare logs.",
  alternates: { canonical: "/products/hostel" },
};

export default function HostelRoute() {
  return <HostelManagementPage />;
}
