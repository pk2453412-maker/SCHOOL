import type { Metadata } from "next";
import { WebsiteStudioPage } from "@/features/marketing/products/website-builder/WebsiteStudioPage";

export const metadata: Metadata = {
  title: "School Website Builder — Arclivo School Cloud",
  description:
    "Design, review, and publish custom-domain school websites across 20 curated educational templates with draft approval and admission forms.",
  alternates: { canonical: "/products/school-website" },
};

export default function SchoolWebsiteRoute() {
  return <WebsiteStudioPage />;
}
