import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestCallbackPage } from "@/features/marketing/sales-conversion/RequestCallbackPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Request a Callback | Arclivo School Cloud",
  description:
    "Request a direct phone conversation with an Arclivo School Cloud specialist regarding ERP workflows, fees, attendance, or licensing.",
  alternates: { canonical: "/request-callback" },
};

export default function RequestCallbackRoute() {
  return (
    <Suspense fallback={<div className="marketing-container py-16 text-sm text-[#475467]">Loading callback form...</div>}>
      <RequestCallbackPage />
    </Suspense>
  );
}
