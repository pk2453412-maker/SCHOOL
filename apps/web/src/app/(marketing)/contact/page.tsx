import type { Metadata } from "next";
import { ContactSalesPage } from "@/features/marketing/sales-conversion/ContactSalesPage";

export const metadata: Metadata = {
  title: "Contact — Arclivo School Cloud",
  description:
    "Connect with the Arclivo School Cloud institutional onboarding, pricing consultation, website studio, or security teams.",
  alternates: { canonical: "/contact" },
};

export default async function ContactRoute({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  return <ContactSalesPage key={category} category={category} />;
}
