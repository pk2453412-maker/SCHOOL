import type { Metadata } from "next";
import { FaqDirectoryPage } from "@/features/marketing/legal/FaqDirectoryPage";

export const metadata: Metadata = {
  title: "Frequently Asked Questions — Arclivo School Cloud",
  description:
    "Answers for school owners, principals, accountants, and administrators covering ERP operations, school websites, branded apps, pricing, and tenant security.",
  alternates: { canonical: "/faq" },
};

export default function FaqRoute() {
  return <FaqDirectoryPage />;
}
