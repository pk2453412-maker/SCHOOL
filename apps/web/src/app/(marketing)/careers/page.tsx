import type { Metadata } from "next";
import { CareersPageClient } from "@/features/marketing/careers/CareersPageClient";

export const metadata: Metadata = {
  title: "Careers at ArclivoLabs | Arclivo School Cloud",
  description:
    "Explore areas of work, company principles, and confirmed hiring availability at ArclivoLabs building Arclivo School Cloud.",
  alternates: { canonical: "/careers" },
};

export default function CareersRoute() {
  return <CareersPageClient />;
}
