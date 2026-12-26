import { Suspense } from "react";
import type { Metadata } from "next";
import { BookDemoPage } from "@/features/marketing/demo-booking/BookDemoPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book a Consultation — Arclivo School Cloud",
  description:
    "Schedule an institutional walkthrough of Arclivo School Cloud ERP, website studio, student/parent portals, and branded mobile experiences.",
  alternates: { canonical: "/book-demo" },
};

export default function BookDemoRoute() {
  return (
    <Suspense
      fallback={
        <div className="marketing-container min-h-screen py-16 text-sm text-[#565D69]" role="status">
          Loading consultation form...
        </div>
      }
    >
      <BookDemoPage />
    </Suspense>
  );
}
