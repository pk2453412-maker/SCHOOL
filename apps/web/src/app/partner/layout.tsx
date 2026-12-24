import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Arclivo Sales Partner",
  manifest: "/partner/manifest.webmanifest",
  icons: { icon: "/partner/icons/192.png", apple: "/partner/icons/180.png" },
  appleWebApp: { capable: true, title: "Arclivo Partner" },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#0f172a" };

export default function PartnerLayout({ children }: { children: ReactNode }) {
  return children;
}
