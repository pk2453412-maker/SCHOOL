import type { Metadata } from "next";
import { SupportCenterPage } from "@/features/marketing/support/SupportCenterPage";

export const metadata: Metadata = {
  title: "Customer Support Center | Arclivo School Cloud",
  description:
    "Find Help Center guides, product documentation, mobile installation steps, and secure role-scoped portal support channels.",
  alternates: { canonical: "/customer-support" },
};

export default function CustomerSupportRoute() {
  return <SupportCenterPage />;
}
