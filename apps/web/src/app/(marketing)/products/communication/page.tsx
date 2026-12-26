import type { Metadata } from "next";
import { CommunicationHubPage } from "@/features/marketing/products/communication/CommunicationHubPage";

export const metadata: Metadata = {
  title: "School Communication — Arclivo School Cloud",
  description:
    "Publish school circulars, manage portal inbox conversations, verify recipient consent, and configure external messaging channels safely.",
  alternates: { canonical: "/products/communication" },
};

export default function CommunicationRoute() {
  return <CommunicationHubPage />;
}
