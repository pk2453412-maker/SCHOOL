import type { Metadata } from "next";
import { AboutCompanyPage } from "@/features/marketing/company/AboutCompanyPage";

export const metadata: Metadata = {
  title: "About Arclivo School Cloud — Mission & Architecture",
  description:
    "Learn how Arclivo School Cloud unifies multi-tenant ERP operations, institutional website publishing, and verified school portals under strict architectural boundaries.",
  alternates: { canonical: "/about" },
};

export default function AboutRoute() {
  return <AboutCompanyPage />;
}
