import type { Metadata } from "next";
import { GuidedProductDemoPage } from "@/features/marketing/demonstrations/GuidedProductDemoPage";

export const metadata: Metadata = {
  title: "Interactive Product Demo — Arclivo School Cloud",
  description:
    "Step inside an isolated demonstration of Arclivo's School ERP, attendance registers, fee ledgers, digital classrooms, websites, and mobile suite.",
  alternates: { canonical: "/demo" },
};

export default function ProductDemoRoute() {
  return <GuidedProductDemoPage />;
}
