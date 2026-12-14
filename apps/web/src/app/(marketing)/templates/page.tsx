import { Suspense } from "react";
import type { Metadata } from "next";
import { listPublicWebsiteTemplates } from "@/server/marketing/public-templates.service";
import { TemplateGalleryPage } from "@/features/marketing/template-gallery/TemplateGalleryPage";

export const metadata: Metadata = {
  title: "School Website Templates Gallery — Arclivo School Cloud",
  description:
    "Explore verified K-12, kindergarten, STEM, traditional academic, and multi-campus website templates built into Arclivo Studio.",
  alternates: { canonical: "/templates" },
};

export default function TemplatesRoute() {
  const templates = listPublicWebsiteTemplates();
  return (
    <Suspense fallback={<div className="marketing-container py-16 text-sm text-[#565D69]">Loading architectural template gallery...</div>}>
      <TemplateGalleryPage templates={templates} />
    </Suspense>
  );
}
