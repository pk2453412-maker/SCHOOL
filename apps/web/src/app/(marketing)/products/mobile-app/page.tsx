import type { Metadata } from "next";
import { MobileAppsSuitePage } from "@/features/marketing/products/mobile-apps/MobileAppsSuitePage";

export const metadata: Metadata = {
  title: "School Mobile Application — Arclivo School Cloud",
  description:
    "Deliver school-branded Android APK configuration and iPhone Safari PWA access for students, parents, teachers, and school staff.",
  alternates: { canonical: "/products/mobile-app" },
};

export default function MobileAppRoute() {
  return <MobileAppsSuitePage />;
}
