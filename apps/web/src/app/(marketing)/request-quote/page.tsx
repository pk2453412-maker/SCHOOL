import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestQuotePage } from "@/features/marketing/sales-conversion/RequestQuotePage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Request a School Quotation | Arclivo School Cloud",
  description:
    "Provide your school strength, branches, and module priorities to request a tailored institutional quotation from ArclivoLabs.",
  alternates: { canonical: "/request-quote" },
};

export default function RequestQuoteRoute() {
  return (
    <Suspense fallback={<div className="marketing-container py-16 text-sm text-[#475467]">Loading quotation configurator...</div>}>
      <RequestQuotePage />
    </Suspense>
  );
}
